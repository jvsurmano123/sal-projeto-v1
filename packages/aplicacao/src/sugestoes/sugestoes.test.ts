import { describe, expect, it } from 'vitest';
import type { FatoDoCampo, LancamentoDoCampo, UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
  criarSugestoesEmMemoria,
} from '../testes/index.ts';
import { criarRegistrarLancamento } from '../campo/servidor/registrarLancamento.ts';
import { criarAcaoDoConsultorNaSugestao } from './acaoDoConsultor.ts';
import { criarDecidirSugestaoPelaFazenda } from './decidirSugestaoPelaFazenda.ts';
import type { MarcadorDeSuspeitas, SugestaoParaDecidir } from './portas.ts';

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 6,
    instrucaoSacos: 2,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const ORIGINAL: LancamentoDoCampo = lancamentoDeTeste(DISTRIBUICAO);
const SUGESTAO = '0190f3a2-7c4e-7a10-9b1d-00000000e201';
const REPETIDA = '0190f3a2-7c4e-7a10-9b1d-00000000e202';

const CONSULTOR: UsuarioParaAutorizar = {
  id: 'consultora',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: [],
};
const GERENTE: UsuarioParaAutorizar = { ...usuarioDoCampo('gerente'), id: 'gerente' };

function sugestao(mudancas: Partial<SugestaoParaDecidir> = {}): SugestaoParaDecidir {
  return {
    id: SUGESTAO,
    fazendaId: I.fazenda,
    regra: 'fora_da_faixa',
    situacao: 'sugerida',
    sacosSugeridos: 9,
    sacosVigentes: null,
    lancamento: ORIGINAL,
    situacaoDoLancamento: 'aceito',
    ...mudancas,
  };
}

function montar(sugestoes: ReadonlyArray<SugestaoParaDecidir> = [sugestao()]) {
  const memoria = criarSugestoesEmMemoria(pacoteDoCampoDeTeste(), sugestoes);
  const decidir = criarDecidirSugestaoPelaFazenda({
    sugestoes: memoria.repositorio,
    lancamentos: { lerPacote: memoria.lerPacote },
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9100'),
  });
  return { memoria, decidir };
}

const pedido = { fazendaId: I.fazenda, sugestaoId: SUGESTAO, decisao: 'aceita' as const, motivo: null };

describe('D-951 · D-1029 · a fazenda decide a sugestão de correção', () => {
  it('o gerente aceita: a correção entra no livro sobre o original e o saldo é refeito', async () => {
    const { memoria, decidir } = montar();
    expect(await decidir({ ...pedido, usuario: GERENTE })).toEqual({ ok: true, valor: { id: SUGESTAO, versao: 2 } });
    expect(memoria.livro()).toMatchObject([{ tipo: 'correcao', sobre: ORIGINAL.id, autorId: GERENTE.id, sacos: 9 }]);
    expect(memoria.pacoteAtual().suplementos[0]?.sacos).toBe(9);
    expect(memoria.pacoteAtual().camadas.map(({ sacosRestantes }) => sacosRestantes)).toEqual([1, 8]);
    expect(memoria.sugestao(SUGESTAO)?.situacao).toBe('aceita');
  });

  it('o consultor, o dono e o capataz não aceitam, e nada muda', async () => {
    const { memoria, decidir } = montar();
    for (const usuario of [CONSULTOR, usuarioDoCampo('capataz')]) {
      expect(await decidir({ ...pedido, usuario })).toEqual({
        ok: false,
        erro: { codigo: 'sugestao_so_admin_ou_gerente' },
      });
    }
    expect(memoria.livro()).toEqual([]);
    expect(memoria.pacoteAtual().suplementos[0]?.sacos).toBe(12);
  });

  it('recusar sem motivo é recusado; com motivo, o motivo fica na sugestão', async () => {
    const { memoria, decidir } = montar();
    const usuario = usuarioDoCampo('admin');
    expect(await decidir({ ...pedido, usuario, decisao: 'recusada', motivo: '  ' })).toEqual({
      ok: false,
      erro: { codigo: 'motivo_da_recusa_obrigatorio' },
    });
    expect(await decidir({ ...pedido, usuario, decisao: 'recusada', motivo: 'o lote recebeu reforço' })).toMatchObject({
      ok: true,
    });
    expect(memoria.sugestao(SUGESTAO)).toMatchObject({ situacao: 'recusada', motivo: 'o lote recebeu reforço' });
    expect(memoria.livro()).toEqual([]);
  });

  it('aceitar a distribuição repetida anula o original e devolve os sacos', async () => {
    const { memoria, decidir } = montar([
      sugestao({ id: REPETIDA, regra: 'distribuicao_repetida', sacosSugeridos: null }),
    ]);
    expect(await decidir({ ...pedido, sugestaoId: REPETIDA, usuario: GERENTE })).toMatchObject({ ok: true });
    expect(memoria.livro()).toMatchObject([{ tipo: 'anulacao', sobre: ORIGINAL.id, sacos: null }]);
    expect(memoria.pacoteAtual().suplementos[0]?.sacos).toBe(18);
  });

  it('duas marcas no mesmo lançamento: aceitar a primeira fecha a outra e o saldo muda uma vez só', async () => {
    const OUTRA = '0190f3a2-7c4e-7a10-9b1d-00000000e203';
    const { memoria, decidir } = montar([sugestao(), sugestao({ id: OUTRA, regra: 'salto_no_historico' })]);
    expect(await decidir({ ...pedido, usuario: GERENTE })).toMatchObject({ ok: true });
    expect(memoria.sugestao(OUTRA)).toMatchObject({
      situacao: 'descartada',
      motivo: 'Lançamento já corrigido por outra sugestão aceita',
    });
    expect(await decidir({ ...pedido, sugestaoId: OUTRA, usuario: GERENTE })).toEqual({
      ok: false,
      erro: { codigo: 'sugestao_ja_decidida' },
    });
    expect(memoria.pacoteAtual().suplementos[0]?.sacos).toBe(9);
    expect(memoria.livro()).toHaveLength(1);
  });

  it('corrigir de novo um lançamento já corrigido parte do valor vigente', async () => {
    const { memoria, decidir } = montar([sugestao({ sacosVigentes: 9, sacosSugeridos: 8 })]);
    expect(await decidir({ ...pedido, usuario: GERENTE })).toMatchObject({ ok: true });
    expect(memoria.pacoteAtual().suplementos[0]?.sacos).toBe(13);
  });

  it('anular o repetido depois de uma correção devolve os sacos vigentes', async () => {
    const { memoria, decidir } = montar([
      sugestao({ id: REPETIDA, regra: 'distribuicao_repetida', sacosSugeridos: null, sacosVigentes: 4 }),
    ]);
    expect(await decidir({ ...pedido, sugestaoId: REPETIDA, usuario: GERENTE })).toMatchObject({ ok: true });
    expect(memoria.pacoteAtual().suplementos[0]?.sacos).toBe(16);
  });

  it('quando outro lançamento entra no meio, relê o pacote e grava uma vez', async () => {
    const { memoria, decidir } = montar();
    memoria.refazerUmaVez();
    expect(await decidir({ ...pedido, usuario: GERENTE })).toMatchObject({ ok: true });
    expect(memoria.livro()).toHaveLength(1);
  });

  it('só a distribuição aceita e ainda não decidida aceita a sugestão', async () => {
    const decidida = montar([sugestao({ situacao: 'aceita' })]);
    expect(await decidida.decidir({ ...pedido, usuario: GERENTE })).toEqual({
      ok: false,
      erro: { codigo: 'sugestao_ja_decidida' },
    });
    const anulado = montar([sugestao({ situacaoDoLancamento: 'anulado' })]);
    expect(await anulado.decidir({ ...pedido, usuario: GERENTE })).toEqual({
      ok: false,
      erro: { codigo: 'sugestao_fora_da_distribuicao' },
    });
  });
});

describe('D-337 · D-1029 · o consultor transforma, descarta ou marca à mão', () => {
  it('só a equipe Máxima da fazenda age, e descartar ou marcar exige motivo', async () => {
    const { memoria } = montar();
    const agir = criarAcaoDoConsultorNaSugestao(memoria.repositorio);
    expect(
      await agir({ usuario: GERENTE, acao: 'sugerir', fazendaId: I.fazenda, sugestaoId: SUGESTAO, sacos: 2 }),
    ).toEqual({ ok: false, erro: { codigo: 'sugestao_so_pela_equipe_maxima' } });
    expect(
      await agir({ usuario: CONSULTOR, acao: 'sugerir', fazendaId: I.fazenda, sugestaoId: SUGESTAO, sacos: 2 }),
    ).toMatchObject({ ok: true });
    expect(
      await agir({ usuario: CONSULTOR, acao: 'descartar', fazendaId: I.fazenda, sugestaoId: SUGESTAO, motivo: ' ' }),
    ).toEqual({ ok: false, erro: { codigo: 'motivo_obrigatorio' } });
    expect(
      await agir({
        usuario: CONSULTOR,
        acao: 'marcar',
        fazendaId: I.fazenda,
        eventoId: ORIGINAL.id,
        sacos: 2,
        motivo: '',
      }),
    ).toEqual({ ok: false, erro: { codigo: 'motivo_obrigatorio' } });
  });
});

describe('D-653 · D-993 · as regras de suspeita rodam no servidor ao gravar a distribuição', () => {
  function registrarCom(suspeitas: MarcadorDeSuspeitas) {
    const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
    const registrar = criarRegistrarLancamento({
      lancamentos,
      autores: criarAutoresDoCampoEmMemoria({}),
      relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
      ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9200'),
      suspeitas,
    });
    return { lancamentos, registrar };
  }

  const comando = (lancamento: LancamentoDoCampo) => ({
    usuario: usuarioDoCampo('capataz'),
    aparelhoId: 'celular-a',
    segredoHash: 'a'.repeat(64),
    lancamento,
  });

  it('a distribuição fora da faixa é marcada para o consultor', async () => {
    const { memoria } = montar();
    const { registrar } = registrarCom(memoria.repositorio);
    const lancamento = lancamentoDeTeste({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO.payload, sacos: 7 } });
    expect(await registrar(comando(lancamento))).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
    expect(memoria.marcas()).toEqual([
      {
        fazendaId: I.fazenda,
        eventoId: lancamento.id,
        regra: 'fora_da_faixa',
        titulo: 'Fora da faixa · Cocho do Buriti · 03/12',
        descricao: '7 sacos para uma instrução de 2 sacos (o limite é 6).',
        destaque: '7 sacos',
        sugestao: 'Conferir os sacos com quem lançou',
      },
    ]);
  });

  it('a distribuição dentro da faixa não é marcada', async () => {
    const { memoria } = montar();
    const { registrar } = registrarCom(memoria.repositorio);
    await registrar(comando(lancamentoDeTeste(DISTRIBUICAO)));
    expect(memoria.marcas()).toEqual([]);
  });

  it('uma falha ao marcar nunca impede o lançamento de gravar', async () => {
    const quebrado: MarcadorDeSuspeitas = { marcar: () => Promise.reject(new Error('banco fora')) };
    const { registrar, lancamentos } = registrarCom(quebrado);
    const lancamento = lancamentoDeTeste({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO.payload, sacos: 7 } });
    expect(await registrar(comando(lancamento))).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
    expect(lancamentos.gravados()).toHaveLength(1);
  });
});
