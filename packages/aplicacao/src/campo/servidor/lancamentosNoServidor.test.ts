import { describe, expect, it } from 'vitest';
import { type FatoDoCampo, type UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarDecidirLancamento } from './decidirLancamento.ts';
import { criarRegistrarLancamento, criarRegistrarLancamentos } from './registrarLancamento.ts';

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const TRANSFERENCIA: FatoDoCampo = {
  tipo: 'transferencia',
  payload: {
    loteId: I.loteGarrotes,
    destinos: [
      {
        pastoId: I.pastoIpe,
        juntarComLoteId: null,
        novoNome: null,
        linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
      },
    ],
  },
};

const OUTRO_USUARIO = '00000000-0000-4000-8018-000000000099';
const admin: UsuarioParaAutorizar = { ...usuarioDoCampo('admin'), id: OUTRO_USUARIO };
const gerente: UsuarioParaAutorizar = { ...usuarioDoCampo('gerente'), id: OUTRO_USUARIO };

function montar(pacote = pacoteDoCampoDeTeste({ versoes: {} }), autores = criarAutoresDoCampoEmMemoria({})) {
  const lancamentos = criarLancamentosEmMemoria(pacote);
  const dependencias = {
    lancamentos,
    autores,
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  };
  return {
    lancamentos,
    registrar: criarRegistrarLancamento(dependencias),
    registrarVarios: criarRegistrarLancamentos(dependencias),
    decidir: criarDecidirLancamento(dependencias),
  };
}

const SEGREDO_HASH = 'a'.repeat(64);
const SEGREDO_HASH_ERRADO = 'b'.repeat(64);

const comando = (lancamento = lancamentoDeTeste(DISTRIBUICAO), aparelhoId = 'celular-a') => ({
  usuario: usuarioDoCampo('capataz'),
  aparelhoId,
  segredoHash: SEGREDO_HASH,
  lancamento,
});

describe('D-206 · D-713 · registrar lançamento do campo no servidor', () => {
  it('reenviar o mesmo lançamento grava uma vez só', async () => {
    const { registrar, lancamentos } = montar();
    const enviado = comando();
    expect(await registrar(enviado)).toEqual({ ok: true, valor: { situacao: 'aceito', repeticao: 'primeira_vez' } });
    expect(await registrar(enviado)).toEqual({ ok: true, valor: { situacao: 'aceito', repeticao: 'ja_gravado' } });
    expect(lancamentos.gravados()).toHaveLength(1);
    expect(lancamentos.pacoteAtual().suplementos[0]?.sacos).toBe(7);
  });

  it('quem perdeu a permissão depois de gravar ainda recebe a situação do que já entrou', async () => {
    const { registrar } = montar();
    const enviado = comando();
    await registrar(enviado);
    const semPerfil = await registrar({ ...enviado, usuario: usuarioDoCampo('leitura') });
    expect(semPerfil).toMatchObject({ ok: true, valor: { repeticao: 'ja_gravado' } });
  });

  it('ENG-090 · a mesma chave com outro conteúdo é recusada', async () => {
    const { registrar } = montar();
    const primeiro = lancamentoDeTeste(DISTRIBUICAO);
    await registrar(comando(primeiro));
    const payload = { ...DISTRIBUICAO.payload, sacos: 1 };
    const outro = lancamentoDeTeste({ tipo: 'distribuicao', payload }, { id: primeiro.id });
    expect(await registrar(comando(outro))).toEqual({ ok: false, erro: { codigo: 'chave_reutilizada' } });
  });

  it('D-058 · perfil sem permissão é recusado e nada é gravado', async () => {
    const { registrar, lancamentos } = montar();
    const recusado = await registrar({ ...comando(), usuario: usuarioDoCampo('vaqueiro') });
    expect(recusado).toMatchObject({ ok: false, erro: { codigo: 'acao_fora_do_perfil' } });
    expect(lancamentos.gravados()).toHaveLength(0);
  });

  it('D-206 · outro aparelho com versão antiga vai para revisão sem mexer no saldo', async () => {
    const { registrar, lancamentos } = montar();
    await registrar(comando());
    const conflito = await registrar(comando(lancamentoDeTeste(DISTRIBUICAO), 'celular-b'));
    expect(conflito).toMatchObject({ ok: true, valor: { situacao: 'em_revisao' } });
    expect(lancamentos.pacoteAtual().suplementos[0]?.sacos).toBe(7);
  });

  it('regra que não passa no servidor vai para revisão humana', async () => {
    const { registrar } = montar();
    const payload = { ...DISTRIBUICAO.payload, sacos: 99 };
    const demais = await registrar(comando(lancamentoDeTeste({ tipo: 'distribuicao', payload })));
    expect(demais).toMatchObject({ ok: true, valor: { situacao: 'em_revisao' } });
  });

  it('D-709 · o lançado ontem sem internet e enviado hoje é aceito no dia do fato', async () => {
    const { registrar } = montar();
    const ontem = { diaFato: '2026-12-02', registradoEm: '2026-12-02T15:00:00.000Z' };
    expect(await registrar(comando(lancamentoDeTeste(DISTRIBUICAO, ontem)))).toMatchObject({
      ok: true,
      valor: { situacao: 'aceito' },
    });
  });

  it('celular com relógio adiantado não grava no futuro', async () => {
    const { registrar } = montar();
    const amanha = { diaFato: '2026-12-04', registradoEm: '2026-12-04T15:00:00.000Z' };
    expect(await registrar(comando(lancamentoDeTeste(DISTRIBUICAO, amanha)))).toMatchObject({
      ok: true,
      valor: { situacao: 'em_revisao' },
    });
  });

  it('refaz quando outro lançamento entrou no meio e desiste depois de muitas tentativas', async () => {
    const { registrar, lancamentos } = montar();
    lancamentos.recusarPorCorrida(3);
    expect(await registrar(comando())).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
    lancamentos.recusarPorCorrida(50);
    expect(await registrar(comando(lancamentoDeTeste(DISTRIBUICAO)))).toEqual({
      ok: false,
      erro: { codigo: 'falha_no_servidor' },
    });
  });
});

describe('D-897 · uma remessa lê o pacote uma vez e relê só quando precisa refazer', () => {
  const COMENTARIO = (indice: number): FatoDoCampo => ({
    tipo: 'acao_comentada',
    payload: { acaoId: I.acao, texto: `comentário ${String(indice)}` },
  });

  function remessa(quantidade: number) {
    const { registrarVarios, lancamentos } = montar();
    const feitos = Array.from({ length: quantidade }, (_, indice) => lancamentoDeTeste(COMENTARIO(indice)));
    return { registrarVarios, lancamentos, feitos };
  }

  it('50 eventos aceitos leem o pacote uma vez só', async () => {
    const { registrarVarios, lancamentos, feitos } = remessa(50);
    const resultados = await registrarVarios({
      usuario: usuarioDoCampo('capataz'),
      aparelhoId: 'celular-a',
      lancamentos: feitos,
    });
    expect(resultados).toHaveLength(50);
    expect(resultados.every(({ ok }) => ok)).toBe(true);
    expect(lancamentos.leiturasDoPacote()).toBe(1);
    expect(lancamentos.gravados()).toHaveLength(50);
  });

  it('um refazer relê o pacote uma vez e continua a remessa', async () => {
    const { registrarVarios, lancamentos, feitos } = remessa(2);
    lancamentos.recusarPorCorrida(1);
    const resultados = await registrarVarios({
      usuario: usuarioDoCampo('capataz'),
      aparelhoId: 'celular-a',
      lancamentos: feitos,
    });
    expect(resultados.every(({ ok }) => ok)).toBe(true);
    expect(lancamentos.leiturasDoPacote()).toBe(2);
    expect(lancamentos.gravados()).toHaveLength(2);
  });

  it('D-995 · 62 dias atrás ainda entra', async () => {
    const { registrar } = montar();
    const limite = lancamentoDeTeste(COMENTARIO(0), { diaFato: '2026-10-02' });
    expect(await registrar(comando(limite))).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
  });

  it('D-995 · registro de 70 dias feito no próprio dia entra', async () => {
    const { registrar } = montar();
    const antigo = lancamentoDeTeste(COMENTARIO(2), {
      diaFato: '2026-09-24',
      registradoEm: '2026-09-24T12:00:00.000Z',
    });
    expect(await registrar(comando(antigo))).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
  });

  it('D-995 · 63 dias atrás é recusado com o limite da janela', async () => {
    const { registrar, lancamentos } = montar();
    const fora = lancamentoDeTeste(COMENTARIO(1), { diaFato: '2026-10-01' });
    expect(await registrar(comando(fora))).toEqual({
      ok: false,
      erro: { codigo: 'fora_da_janela_do_campo', limite: 62 },
    });
    expect(lancamentos.gravados()).toHaveLength(0);
  });
});

describe('D-897 · idempotência com efeito no estoque', () => {
  const DISTRIBUICAO_DE = (sacos: number) =>
    lancamentoDeTeste({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO.payload, sacos } });
  const comandoDaRemessa = (lancamentos: ReadonlyArray<ReturnType<typeof DISTRIBUICAO_DE>>) => ({
    usuario: usuarioDoCampo('capataz'),
    aparelhoId: 'celular-a',
    lancamentos,
  });
  const saldo = (lancamentos: ReturnType<typeof montar>['lancamentos']) =>
    lancamentos.pacoteAtual().suplementos.find(({ id }) => id === I.mineral)?.sacos;
  const versao = (lancamentos: ReturnType<typeof montar>['lancamentos']) =>
    lancamentos.pacoteAtual().versoes[`suplemento:${I.mineral}`];

  it('um refazer no meio da remessa não consome o estoque duas vezes', async () => {
    const { registrarVarios, lancamentos } = montar();
    lancamentos.recusarPorCorrida(1);
    const resultados = await registrarVarios(comandoDaRemessa([DISTRIBUICAO_DE(5), DISTRIBUICAO_DE(5)]));
    expect(resultados.every(({ ok }) => ok)).toBe(true);
    expect(saldo(lancamentos)).toBe(2);
    expect(versao(lancamentos)).toBe(2);
    expect(lancamentos.leiturasDoPacote()).toBe(2);
  });

  it('reenviar a mesma remessa devolve ja_gravado sem dobrar o efeito', async () => {
    const { registrarVarios, lancamentos } = montar();
    const remessa = comandoDaRemessa([DISTRIBUICAO_DE(5), DISTRIBUICAO_DE(5)]);
    await registrarVarios(remessa);
    const repetidos = await registrarVarios(remessa);
    expect(repetidos.map((resultado) => (resultado.ok ? resultado.valor.repeticao : 'erro'))).toEqual([
      'ja_gravado',
      'ja_gravado',
    ]);
    expect(saldo(lancamentos)).toBe(2);
    expect(versao(lancamentos)).toBe(2);
  });

  it('um evento novo depois dos repetidos aplica uma vez', async () => {
    const { registrarVarios, lancamentos } = montar();
    const remessa = comandoDaRemessa([DISTRIBUICAO_DE(5), DISTRIBUICAO_DE(5)]);
    await registrarVarios(remessa);
    await registrarVarios(remessa);
    const novo = await registrarVarios(comandoDaRemessa([DISTRIBUICAO_DE(2)]));
    expect(novo).toMatchObject([{ ok: true, valor: { situacao: 'aceito' } }]);
    expect(saldo(lancamentos)).toBe(0);
    expect(versao(lancamentos)).toBe(3);
  });
});

describe('D-987 · D-956 · lançamento de outra pessoa no mesmo aparelho', () => {
  const OUTRA_PESSOA = '00000000-0000-4000-8018-000000000099';

  function comAutor(
    pares: Parameters<typeof criarAutoresDoCampoEmMemoria>[1],
    situacao: 'ativa' | 'desativada' = 'ativa',
  ) {
    const comSessao = [
      ...(pares ?? []),
      {
        aparelhoId: 'celular-a',
        usuarioId: I.usuario,
        fazendaId: I.fazenda,
        registradoEm: '2026-12-03T10:00:00.000Z',
        segredoHash: SEGREDO_HASH,
      },
    ];
    return montar(
      pacoteDoCampoDeTeste({ versoes: {} }),
      criarAutoresDoCampoEmMemoria({ [OUTRA_PESSOA]: { perfil: 'capataz', ativo: situacao === 'ativa' } }, comSessao),
    );
  }

  it('aceita o autor registrado no aparelho antes do lançamento', async () => {
    const { registrar, lancamentos } = comAutor([
      {
        aparelhoId: 'celular-a',
        usuarioId: OUTRA_PESSOA,
        fazendaId: I.fazenda,
        registradoEm: '2026-12-03T11:00:00.000Z',
        segredoHash: SEGREDO_HASH,
      },
    ]);
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    expect(await registrar(comando(deOutraPessoa))).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
    expect(lancamentos.gravados()[0]?.autorId).toBe(OUTRA_PESSOA);
  });

  it('recusa quando o par não existe no aparelho', async () => {
    const { registrar, lancamentos } = comAutor([]);
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    expect(await registrar(comando(deOutraPessoa))).toEqual({ ok: false, erro: { codigo: 'autor_fora_do_aparelho' } });
    expect(lancamentos.gravados()).toHaveLength(0);
  });

  it('D-987 · autor desativado sem par vai para revisão em nome da sessão, com o autor declarado', async () => {
    const { registrar, lancamentos } = comAutor([], 'desativada');
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    expect(await registrar(comando(deOutraPessoa))).toMatchObject({ ok: true, valor: { situacao: 'em_revisao' } });
    const [gravado] = lancamentos.gravados();
    expect(gravado?.autorId).toBe(usuarioDoCampo('capataz').id);
    expect(gravado?.motivoDaRevisao).toEqual({
      codigo: 'autor_desativado',
      motivo: 'autor_desativado',
      autor_declarado: OUTRA_PESSOA,
    });
  });

  it('D-987 · autor inexistente sem par é recusado, não vai para revisão', async () => {
    const { registrar, lancamentos } = comAutor([]);
    const autorInexistente = '01900000-0000-4000-8018-0000000000ff';
    const deAutorInexistente = lancamentoDeTeste(DISTRIBUICAO, { autorId: autorInexistente });
    expect(await registrar(comando(deAutorInexistente))).toEqual({
      ok: false,
      erro: { codigo: 'autor_de_outra_fazenda' },
    });
    expect(lancamentos.gravados()).toHaveLength(0);
  });

  it('recusa quando o par foi registrado depois do lançamento', async () => {
    const { registrar } = comAutor([
      {
        aparelhoId: 'celular-a',
        usuarioId: OUTRA_PESSOA,
        fazendaId: I.fazenda,
        registradoEm: '2026-12-03T13:00:00.000Z',
        segredoHash: SEGREDO_HASH,
      },
    ]);
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    expect(await registrar(comando(deOutraPessoa))).toEqual({ ok: false, erro: { codigo: 'autor_fora_do_aparelho' } });
  });

  it('recusa quando o autor não é da mesma fazenda', async () => {
    const { registrar } = montar(
      pacoteDoCampoDeTeste({ versoes: {} }),
      criarAutoresDoCampoEmMemoria({ [OUTRA_PESSOA]: { perfil: 'capataz', fazendaId: 'outra-fazenda' } }, [
        {
          aparelhoId: 'celular-a',
          usuarioId: OUTRA_PESSOA,
          fazendaId: I.fazenda,
          registradoEm: '2026-12-03T11:00:00.000Z',
          segredoHash: SEGREDO_HASH,
        },
        {
          aparelhoId: 'celular-a',
          usuarioId: I.usuario,
          fazendaId: I.fazenda,
          registradoEm: '2026-12-03T10:00:00.000Z',
          segredoHash: SEGREDO_HASH,
        },
      ]),
    );
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    expect(await registrar(comando(deOutraPessoa))).toEqual({ ok: false, erro: { codigo: 'autor_de_outra_fazenda' } });
  });

  it('recusa quando o segredo não vai na remessa', async () => {
    const { registrar } = comAutor([
      {
        aparelhoId: 'celular-a',
        usuarioId: OUTRA_PESSOA,
        fazendaId: I.fazenda,
        registradoEm: '2026-12-03T11:00:00.000Z',
        segredoHash: SEGREDO_HASH,
      },
    ]);
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    expect(await registrar({ ...comando(deOutraPessoa), segredoHash: undefined })).toEqual({
      ok: false,
      erro: { codigo: 'autor_fora_do_aparelho' },
    });
  });

  it('recusa quando o segredo é de outro aparelho', async () => {
    const { registrar } = comAutor([
      {
        aparelhoId: 'celular-a',
        usuarioId: OUTRA_PESSOA,
        fazendaId: I.fazenda,
        registradoEm: '2026-12-03T11:00:00.000Z',
        segredoHash: SEGREDO_HASH,
      },
    ]);
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    expect(await registrar({ ...comando(deOutraPessoa), segredoHash: SEGREDO_HASH_ERRADO })).toEqual({
      ok: false,
      erro: { codigo: 'autor_fora_do_aparelho' },
    });
  });

  it('D-986 · autor desativado vai para a revisão em vez de entrar direto', async () => {
    const { registrar, lancamentos } = comAutor(
      [
        {
          aparelhoId: 'celular-a',
          usuarioId: OUTRA_PESSOA,
          fazendaId: I.fazenda,
          registradoEm: '2026-12-03T11:00:00.000Z',
          segredoHash: SEGREDO_HASH,
        },
      ],
      'desativada',
    );
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    expect(await registrar(comando(deOutraPessoa))).toMatchObject({ ok: true, valor: { situacao: 'em_revisao' } });
    expect(lancamentos.gravados()[0]?.motivoDaRevisao).toEqual({ codigo: 'autor_desativado' });
  });
});

describe('D-055 · D-207 · decidir lançamento', () => {
  async function comTransferencia(pacote = pacoteDoCampoDeTeste({ versoes: {} })) {
    const montado = montar(pacote);
    const lancamento = lancamentoDeTeste(TRANSFERENCIA);
    expect(await montado.registrar(comando(lancamento))).toMatchObject({ valor: { situacao: 'aguardando_aprovacao' } });
    return { ...montado, pedido: { fazendaId: I.fazenda, eventoId: lancamento.id, motivo: null } };
  }

  const pastoDoLote = (lancamentos: ReturnType<typeof montar>['lancamentos']) =>
    lancamentos.pacoteAtual().lotes.find(({ id }) => id === I.loteGarrotes)?.pastoId;

  it('D-991 · sem capataz no destino, o gerente recebe e o lote só muda depois', async () => {
    const { decidir, lancamentos, pedido } = await comTransferencia();
    expect(pastoDoLote(lancamentos)).toBe(I.pastoBuriti);
    expect(await decidir({ ...pedido, usuario: gerente, decisao: 'aprovado' })).toEqual({ ok: true, valor: 'aceito' });
    expect(pastoDoLote(lancamentos)).toBe(I.pastoIpe);
    expect(await decidir({ ...pedido, usuario: gerente, decisao: 'aprovado' })).toMatchObject({
      erro: { codigo: 'lancamento_ja_decidido' },
    });
  });

  it('D-967 · com capataz no destino, o admin só recebe depois de dois dias', async () => {
    const pacote = pacoteDoCampoDeTeste({
      versoes: {},
      capatazes: [{ usuarioId: OUTRO_USUARIO, retiros: [I.retiroNorte] }],
    });
    const { decidir, pedido } = await comTransferencia(pacote);
    expect(await decidir({ ...pedido, usuario: admin, decisao: 'aprovado' })).toMatchObject({
      erro: { codigo: 'transferencia_antes_dos_dois_dias' },
    });
    const capataz = { ...usuarioDoCampo('capataz', [I.retiroNorte]), id: OUTRO_USUARIO };
    expect(await decidir({ ...pedido, usuario: capataz, decisao: 'aprovado' })).toEqual({ ok: true, valor: 'aceito' });
  });

  it('a rejeição exige motivo e não muda nada', async () => {
    const { decidir, lancamentos, pedido } = await comTransferencia();
    const rejeitar = { ...pedido, usuario: gerente, decisao: 'rejeitado' as const };
    expect(await decidir(rejeitar)).toMatchObject({ erro: { codigo: 'motivo_da_rejeicao_obrigatorio' } });
    expect(await decidir({ ...rejeitar, motivo: 'Pasto molhado' })).toEqual({ ok: true, valor: 'rejeitado' });
    expect(pastoDoLote(lancamentos)).toBe(I.pastoBuriti);
  });

  it('capataz não aprova e ninguém decide o próprio pedido', async () => {
    const { decidir, pedido } = await comTransferencia();
    const aprovar = { ...pedido, decisao: 'aprovado' as const };
    expect(await decidir({ ...aprovar, usuario: { ...usuarioDoCampo('capataz'), id: OUTRO_USUARIO } })).toMatchObject({
      erro: { codigo: 'transferencia_para_retiro_sem_capataz' },
    });
    expect(await decidir({ ...aprovar, usuario: usuarioDoCampo('gerente') })).toMatchObject({
      erro: { codigo: 'nao_pode_decidir_o_proprio_lancamento' },
    });
  });

  it('D-055 · o gerente não aprova compra, venda e abate do campo; o admin aprova', async () => {
    const venda: FatoDoCampo = {
      tipo: 'venda',
      payload: {
        loteId: I.loteGarrotes,
        linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 10 }],
        pesoVivoKg: null,
        gta: null,
      },
    };
    const { registrar, decidir, lancamentos } = montar();
    const lancamento = lancamentoDeTeste(venda);
    expect(await registrar(comando(lancamento))).toMatchObject({ valor: { situacao: 'aguardando_aprovacao' } });
    const pedido = { fazendaId: I.fazenda, eventoId: lancamento.id, decisao: 'aprovado' as const, motivo: null };
    const gerente = { ...usuarioDoCampo('gerente'), id: OUTRO_USUARIO };
    expect(await decidir({ ...pedido, usuario: gerente })).toMatchObject({
      erro: { codigo: 'compra_venda_abate_so_admin_ou_dono' },
    });
    expect(await decidir({ ...pedido, usuario: admin })).toEqual({ ok: true, valor: 'aceito' });
    expect(lancamentos.pacoteAtual().lotes.find(({ id }) => id === I.loteGarrotes)?.composicao[0]?.cabecas).toBe(90);
  });

  it('T-543 · aprovar com alocação cria o lote no pasto escolhido e rejeita o pedido original', async () => {
    const pastoNovo = '00000000-0000-4000-8003-000000000099';
    const pacote = pacoteDoCampoDeTeste({
      versoes: {},
      pastos: [
        { id: I.pastoBuriti, nome: 'Buriti', retiroId: I.retiroNorte, areaHa: 40 },
        { id: I.pastoIpe, nome: 'Ipê', retiroId: I.retiroNorte, areaHa: 35 },
        { id: pastoNovo, nome: 'Mangueira', retiroId: I.retiroNorte, areaHa: 22 },
      ],
    });
    const { decidir, lancamentos, pedido } = await comTransferencia(pacote);
    const alocacao = [
      { pastoId: I.pastoIpe, cabecas: 60 },
      { pastoId: pastoNovo, cabecas: 40 },
    ];

    expect(await decidir({ ...pedido, usuario: gerente, decisao: 'aprovado', alocacao })).toEqual({
      ok: true,
      valor: 'aceito',
    });
    const novo = lancamentos.pacoteAtual().lotes.find(({ pastoId }) => pastoId === pastoNovo);
    expect(novo?.composicao).toMatchObject([{ cabecas: 40 }]);
    expect(lancamentos.gravados().find(({ lancamento }) => lancamento.id === pedido.eventoId)?.situacao).toBe(
      'rejeitado',
    );
  });

  it('D-991 · a negativa de decisão entra na auditoria', async () => {
    const { decidir, lancamentos, pedido } = await comTransferencia();
    const outro = { ...usuarioDoCampo('capataz', [I.retiroNorte]), id: OUTRO_USUARIO };
    expect(await decidir({ ...pedido, usuario: outro, decisao: 'aprovado' })).toMatchObject({
      erro: { codigo: 'transferencia_para_retiro_sem_capataz' },
    });
    expect(lancamentos.negativas()).toEqual([
      {
        fazendaId: I.fazenda,
        eventoId: pedido.eventoId,
        decisorId: OUTRO_USUARIO,
        codigo: 'transferencia_para_retiro_sem_capataz',
      },
    ]);
  });

  it('a revisão é do admin ou do consultor', async () => {
    const { registrar, decidir } = montar();
    await registrar(comando());
    const conflito = lancamentoDeTeste(DISTRIBUICAO);
    await registrar(comando(conflito, 'celular-b'));
    const pedido = { fazendaId: I.fazenda, eventoId: conflito.id, decisao: 'aprovado' as const, motivo: null };
    expect(await decidir({ ...pedido, usuario: { ...usuarioDoCampo('gerente'), id: OUTRO_USUARIO } })).toMatchObject({
      erro: { codigo: 'revisao_so_por_admin_ou_consultor' },
    });
    const consultor: UsuarioParaAutorizar = {
      id: OUTRO_USUARIO,
      vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
      equipeMaxima: ['consultor'],
    };
    expect(await decidir({ ...pedido, usuario: consultor })).toEqual({ ok: true, valor: 'aceito' });
  });
});
