import 'fake-indexeddb/auto';
import {
  criarCorrigirNoCampo,
  criarDescartarDoCampo,
  criarEnviarFotosDoCampo,
  criarGuardarFotoNoCampo,
  criarLancarNoCampo,
  criarLerCampo,
  criarLerFotosDoCampo,
  criarRegistrarLancamentos,
  criarSincronizarCampo,
  criarTrocarFotoNoCampo,
  type FotoPendente,
  type ResultadoDoEnvio,
  type ServidorDoCampo,
} from '@central/aplicacao';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
  criarServidorDeFotosEmMemoria,
} from '@central/aplicacao/testes';
import { falha, paraInstante, sucesso, type FatoDoCampo, type PacoteDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrirBancoDoAparelho, type BancoDoAparelho } from './bancoDoAparelho.ts';
import { criarCofreDeFotosDexie } from './cofreDeFotosDexie.ts';
import { criarCofreDoCampoDexie } from './cofreDoCampoDexie.ts';

const usuario = usuarioDoCampo('capataz');
const COLEGA = '00000000-0000-4000-8018-000000000077';
const SEM_LOCAL = { latitude: null, longitude: null, precisaoM: null };
const abertos: BancoDoAparelho[] = [];
let sequencia = 0;

function distribuicao(sacos = 1, cochoId: string = I.cochoBuriti): FatoDoCampo {
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos,
      instrucaoSacos: 1,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
    },
  };
}

function criarServidor(inicial: PacoteDoCampo = pacoteDoCampoDeTeste({ versoes: {} })) {
  const lancamentos = criarLancamentosEmMemoria(inicial);
  const registrarVarios = criarRegistrarLancamentos({
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  const respostas = new Map<string, Pick<ResultadoDoEnvio, 'situacao' | 'erro'>>();
  let geracao = Date.parse(inicial.geradoEm);
  const pacoteDeAgora = (): PacoteDoCampo => {
    geracao += 1000;
    return { ...lancamentos.pacoteAtual(), geradoEm: new Date(geracao).toISOString() };
  };
  const servidor: ServidorDoCampo = {
    lerPacote: () => Promise.resolve(sucesso(pacoteDeAgora())),
    lerSituacoes: () => Promise.resolve(sucesso([])),
    registrar: async (_, enviados) => {
      const resultados: ResultadoDoEnvio[] = [];
      for (const lancamento of enviados) {
        const forcada = respostas.get(lancamento.id);
        if (forcada !== undefined) {
          resultados.push({ id: lancamento.id, ...forcada });
          continue;
        }
        const [gravado] = await registrarVarios({ usuario, aparelhoId: 'celular', lancamentos: [lancamento] });
        resultados.push(
          gravado?.ok === true
            ? { id: lancamento.id, situacao: gravado.valor.situacao, erro: null }
            : { id: lancamento.id, situacao: 'recusado', erro: { codigo: gravado?.erro.codigo ?? 'x', campo: null } },
        );
      }
      return sucesso(resultados);
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
  };
  return { servidor, lancamentos, respostas, pacoteDeAgora };
}

function montar(rede = criarServidor(), agora = AGORA_NO_CAMPO) {
  sequencia += 1;
  const banco = abrirBancoDoAparelho(`sem-internet-${String(sequencia)}`);
  abertos.push(banco);
  const cofre = criarCofreDoCampoDexie(banco);
  const cofreFotos = criarCofreDeFotosDexie(banco);
  const fotos = criarServidorDeFotosEmMemoria();
  const relogio = criarRelogioEmMemoria(agora);
  const ids = criarGeradorDeIdEmMemoria(`01900000-0000-7000-${String(9000 + sequencia)}`);
  const fazenda = { fazendaId: I.fazenda };
  const lancar = criarLancarNoCampo({ cofre, relogio, ids });
  const guardar = criarGuardarFotoNoCampo({ cofre: cofreFotos, relogio, ids });
  const dosFotos = { cofreFotos, cofreCampo: cofre };
  return {
    banco,
    cofre,
    cofreFotos,
    fotos,
    rede,
    lancar: async (fato = distribuicao()) => {
      const lancado = await lancar({ usuario, ...fazenda, diaFato: HOJE_NO_CAMPO, fato });
      if (!lancado.ok) throw new Error(lancado.erro.codigo);
      return lancado.valor.id;
    },
    tentarLancar: (fato = distribuicao()) => lancar({ usuario, ...fazenda, diaFato: HOJE_NO_CAMPO, fato }),
    fotografar: async (eventoId: string) => {
      const foto = await guardar({ ...fazenda, eventoId, jpegBase64: '/9j/4AAQ', ...SEM_LOCAL });
      if (!foto.ok) throw new Error('sem foto');
      return foto.valor;
    },
    sincronizar: (servidor = rede.servidor) => criarSincronizarCampo({ cofre, servidor, relogio })(fazenda),
    corrigir: (id: string, fato: FatoDoCampo) =>
      criarCorrigirNoCampo({ cofre, relogio, ids })({ usuario, ...fazenda, id, fato }),
    descartar: (id: string) => criarDescartarDoCampo({ cofre })({ ...fazenda, id, autorId: usuario.id }),
    enviarFotos: (usuarioId: string = usuario.id) =>
      criarEnviarFotosDoCampo({ ...dosFotos, servidor: fotos.servidor })({ ...fazenda, usuarioId }),
    lerFotos: (usuarioId: string = usuario.id) => criarLerFotosDoCampo(dosFotos)({ ...fazenda, usuarioId }),
    trocar: (foto: FotoPendente) =>
      criarTrocarFotoNoCampo({ cofre: cofreFotos, relogio, ids })({ foto, jpegBase64: '/9j/NOVA', ...SEM_LOCAL }),
    ler: async () => {
      const campo = await criarLerCampo({ cofre, relogio })(I.fazenda);
      if (campo === null) throw new Error('sem pacote');
      return campo;
    },
    situacoes: async () => (await cofre.lerFila(I.fazenda)).map(({ situacao }) => situacao),
  };
}

type Aparelho = ReturnType<typeof montar>;

const sacosNaFoto = async (aparelho: Aparelho) =>
  (await aparelho.ler()).foto.suplementos.find(({ id }) => id === I.mineral)?.sacos;

afterEach(() => {
  vi.restoreAllMocks();
  for (const banco of abertos.splice(0)) banco.close();
});

describe('SAA-263 · placar 1 · um item parado não segura os outros nem os dados novos', () => {
  it('recusado e de outra pessoa: os outros sobem, o pacote novo chega e o motivo fica guardado', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const [recusado, deOutra, bom] = [await aparelho.lancar(), await aparelho.lancar(), await aparelho.lancar()];
    aparelho.rede.respostas.set(recusado, {
      situacao: 'recusado',
      erro: { codigo: 'saldo_insuficiente', campo: null },
    });
    aparelho.rede.respostas.set(deOutra, {
      situacao: 'nao_processado',
      erro: { codigo: 'autor_fora_do_aparelho', campo: null },
    });
    const antes = (await aparelho.cofre.lerPacote(I.fazenda))?.geradoEm ?? '';
    expect(await aparelho.sincronizar()).toEqual(sucesso(null));
    const fila = await aparelho.cofre.lerFila(I.fazenda);
    expect(fila.map(({ situacao, erro, enviadoEm }) => [situacao, erro?.codigo, enviadoEm === null])).toEqual([
      ['recusado', 'saldo_insuficiente', true],
      ['aguardando_envio', 'autor_fora_do_aparelho', true],
      ['aceito', undefined, false],
    ]);
    expect(aparelho.rede.lancamentos.gravados().map(({ lancamento }) => lancamento.id)).toEqual([bom]);
    expect(((await aparelho.cofre.lerPacote(I.fazenda))?.geradoEm ?? '') > antes).toBe(true);
  });

  it('um lote que falha no servidor não segura o lote seguinte nem o pacote novo, e a falha aparece', async () => {
    const rede = criarServidor(
      pacoteDoCampoDeTeste({
        versoes: {},
        suplementos: pacoteDoCampoDeTeste().suplementos.map((suplemento) => ({ ...suplemento, sacos: 500 })),
      }),
    );
    const aparelho = montar(rede);
    await aparelho.sincronizar();
    for (let vez = 0; vez < 30; vez += 1) await aparelho.lancar();
    const antes = (await aparelho.cofre.lerPacote(I.fazenda))?.geradoEm ?? '';
    let chamadas = 0;
    const resultado = await aparelho.sincronizar({
      ...rede.servidor,
      registrar: (fazendaId, enviados) => {
        chamadas += 1;
        return chamadas === 1
          ? Promise.resolve(falha({ codigo: 'falha_no_servidor' as const }))
          : rede.servidor.registrar(fazendaId, enviados);
      },
    });
    expect(resultado).toEqual(falha({ codigo: 'falha_no_servidor' }));
    expect(rede.lancamentos.gravados()).toHaveLength(5);
    expect(((await aparelho.cofre.lerPacote(I.fazenda))?.geradoEm ?? '') > antes).toBe(true);
    expect(await aparelho.sincronizar()).toEqual(sucesso(null));
    expect(rede.lancamentos.gravados()).toHaveLength(30);
  });
});

describe('SAA-263 · placar 4 · a foto segue o lançamento corrigido', () => {
  it('rejeitado e corrigido: a foto pendente e a já enviada vão para o lançamento novo', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const enviada = await aparelho.fotografar(id);
    const pendente = await aparelho.fotografar(id);
    await aparelho.cofreFotos.marcar(enviada.id, 'enviada', null);
    await aparelho.cofre.marcar([{ id, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
    expect(await aparelho.corrigir(id, distribuicao(2))).toEqual(sucesso(null));
    const [item] = await aparelho.cofre.lerFila(I.fazenda);
    const novoId = item?.lancamento.id ?? '';
    expect(novoId).not.toBe(id);
    const doNovo = await aparelho.cofreFotos.lerDoEvento(I.fazenda, novoId);
    expect(doNovo).toHaveLength(2);
    expect(doNovo.map(({ id: foto }) => foto)).toContain(pendente.id);
    expect(doNovo.every(({ situacao }) => situacao === 'aguardando_envio')).toBe(true);
    expect((await aparelho.cofreFotos.lerDoEvento(I.fazenda, id)).map(({ id: foto }) => foto)).toEqual([enviada.id]);
  });

  it('se o aplicativo falhar no meio da correção, o lançamento antigo e a foto ficam como estavam', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const foto = await aparelho.fotografar(id);
    await aparelho.cofre.marcar([{ id, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
    vi.spyOn(aparelho.banco.fila, 'delete').mockRejectedValueOnce(new Error('fechou no meio'));
    await expect(aparelho.corrigir(id, distribuicao(2))).rejects.toThrow('fechou no meio');
    const fila = await aparelho.cofre.lerFila(I.fazenda);
    expect(fila.map(({ lancamento, situacao }) => [lancamento.id, situacao])).toEqual([[id, 'rejeitado']]);
    expect(await aparelho.cofreFotos.lerDoEvento(I.fazenda, id)).toEqual([foto]);
  });

  it('descartado: a foto não fica pendente, não é enviada e não é apagada', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    await aparelho.fotografar(id);
    await aparelho.cofre.marcar([{ id, situacao: 'recusado', erro: null, enviadoEm: null }]);
    await aparelho.descartar(id);
    expect((await aparelho.lerFotos()).map(({ caso }) => caso)).toEqual(['sem_lancamento']);
    await aparelho.enviarFotos();
    expect(aparelho.fotos.recebidas()).toEqual([]);
    expect(await aparelho.banco.fotos.count()).toBe(1);
  });
});

describe('SAA-263 · placar 5 · foto com erro definitivo', () => {
  async function comTresFotos() {
    const aparelho = montar();
    await aparelho.sincronizar();
    const fotos: FotoPendente[] = [];
    for (let vez = 0; vez < 3; vez += 1) fotos.push(await aparelho.fotografar(await aparelho.lancar()));
    await aparelho.sincronizar();
    return { aparelho, fotos };
  }

  it.each(['foto_grande_demais', 'foto_invalida', 'campo_invalido'])(
    '%s não segura as outras e não é reenviada sozinha',
    async (codigo) => {
      const { aparelho, fotos } = await comTresFotos();
      const primeira = fotos[0]?.id ?? '';
      aparelho.fotos.recusar(primeira, codigo);
      const enviar = vi.spyOn(aparelho.fotos.servidor, 'guardarFoto');
      expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 2, restantes: 1 }));
      expect((await aparelho.lerFotos()).map(({ foto, caso }) => [foto.id, caso])).toEqual([
        [primeira, 'arquivo_recusado'],
      ]);
      enviar.mockClear();
      await aparelho.enviarFotos();
      expect(enviar).not.toHaveBeenCalled();
    },
  );

  it('evento ainda não encontrado continua aguardando e é tentado de novo', async () => {
    const { aparelho, fotos } = await comTresFotos();
    const primeira = fotos[0]?.id ?? '';
    aparelho.fotos.recusar(primeira, 'evento_nao_encontrado');
    await aparelho.enviarFotos();
    expect((await aparelho.lerFotos()).map(({ caso }) => caso)).toEqual(['aguardando']);
    const enviar = vi.spyOn(aparelho.fotos.servidor, 'guardarFoto');
    await aparelho.enviarFotos();
    expect(enviar).toHaveBeenCalledOnce();
  });

  it('foto de outra pessoa espera quem lançou entrar neste aparelho', async () => {
    const { aparelho } = await comTresFotos();
    expect(await aparelho.enviarFotos(COLEGA)).toEqual(sucesso({ enviadas: 0, restantes: 3 }));
    expect((await aparelho.lerFotos(COLEGA)).map(({ caso }) => caso)).toEqual(Array(3).fill('de_outra_pessoa'));
    expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 3, restantes: 0 }));
  });

  it('avisa quem observa quando só a situação da foto muda', async () => {
    const { aparelho, fotos } = await comTresFotos();
    const avisar = vi.fn();
    const parar = aparelho.cofreFotos.observar(avisar);
    await aparelho.cofreFotos.marcar(fotos[0]?.id ?? '', 'falhou', { codigo: 'foto_invalida', campo: null });
    await vi.waitFor(() => {
      expect(avisar).toHaveBeenCalled();
    });
    parar();
  });
});

describe('SAA-263 · placar 6 · troca de foto', () => {
  async function comFotoRecusada() {
    const aparelho = montar();
    await aparelho.sincronizar();
    const eventoId = await aparelho.lancar();
    const foto = await aparelho.fotografar(eventoId);
    await aparelho.cofreFotos.marcar(foto.id, 'falhou', { codigo: 'foto_grande_demais', campo: null });
    const [lida] = await aparelho.cofreFotos.lerDoEvento(I.fazenda, eventoId);
    if (lida === undefined) throw new Error('sem foto');
    return { aparelho, eventoId, lida };
  }

  it('a nova entra no mesmo lançamento e a antiga sai', async () => {
    const { aparelho, eventoId, lida } = await comFotoRecusada();
    expect((await aparelho.trocar(lida)).ok).toBe(true);
    const fotos = await aparelho.cofreFotos.lerDoEvento(I.fazenda, eventoId);
    expect(fotos.map(({ jpegBase64, situacao }) => [jpegBase64, situacao])).toEqual([['/9j/NOVA', 'aguardando_envio']]);
    expect(await aparelho.cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it.each(['add', 'delete'] as const)('se falhar em "%s", a antiga continua guardada e a nova não', async (passo) => {
    const { aparelho, eventoId, lida } = await comFotoRecusada();
    vi.spyOn(aparelho.banco.fotos, passo).mockRejectedValueOnce(new Error('sem espaço'));
    await expect(aparelho.trocar(lida)).rejects.toThrow('sem espaço');
    expect(await aparelho.cofreFotos.lerDoEvento(I.fazenda, eventoId)).toEqual([lida]);
  });

  it('não troca foto que ainda pode subir', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const foto = await aparelho.fotografar(await aparelho.lancar());
    expect(await aparelho.trocar(foto)).toEqual(falha({ codigo: 'foto_sem_defeito' }));
  });
});

describe('SAA-263 · placar 7 · aceito não soma duas vezes nem some', () => {
  it('duas sincronizações ao mesmo tempo: o pacote atrasado não desfaz o mais novo', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const antigo = aparelho.rede.pacoteDeAgora();
    let soltar: () => void = () => undefined;
    const preso = new Promise<void>((resolver) => {
      soltar = resolver;
    });
    const lenta = aparelho.sincronizar({
      ...aparelho.rede.servidor,
      lerPacote: async () => {
        await preso;
        return sucesso(antigo);
      },
    });
    await new Promise((resolver) => setTimeout(resolver, 20));
    await aparelho.lancar();
    await aparelho.sincronizar();
    expect(await sacosNaFoto(aparelho)).toBe(11);
    soltar();
    await lenta;
    expect(await sacosNaFoto(aparelho)).toBe(11);
    expect(await aparelho.situacoes()).toEqual(['aceito']);
  });

  it('aceito enquanto o pacote baixava, com o relógio do aparelho atrasado: continua na tela', async () => {
    const atrasado = paraInstante(AGORA_NO_CAMPO - 5 * 3_600_000);
    const aparelho = montar(criarServidor(), atrasado);
    await aparelho.sincronizar();
    const semOLancamento = aparelho.rede.pacoteDeAgora();
    const outra = aparelho.sincronizar({
      ...aparelho.rede.servidor,
      lerPacote: async () => {
        await aparelho.lancar();
        await aparelho.cofre.marcarEnviados(
          I.fazenda,
          (await aparelho.cofre.lerFila(I.fazenda)).map(({ lancamento }) => ({
            id: lancamento.id,
            situacao: 'aceito' as const,
            erro: null,
          })),
          new Date(atrasado).toISOString(),
        );
        return sucesso(semOLancamento);
      },
    });
    await outra;
    expect(await sacosNaFoto(aparelho)).toBe(11);
  });

  it('aprovado depois de 62 dias: o aparelho pergunta ao servidor e não fica preso nem soma', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    await aparelho.cofre.marcar([{ id, situacao: 'aguardando_aprovacao', erro: null, enviadoEm: null }]);
    const lerSituacoes = vi.fn(() => Promise.resolve(sucesso([{ id, situacao: 'aceito' as const }])));
    await aparelho.sincronizar({ ...aparelho.rede.servidor, lerSituacoes });
    expect(lerSituacoes).toHaveBeenCalledWith(I.fazenda, [id]);
    expect(await aparelho.situacoes()).toEqual(['aceito']);
    expect(await sacosNaFoto(aparelho)).toBe(12);
  });

  it('resposta atrasada de "não processado" não desfaz o aceito', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const agora = new Date(AGORA_NO_CAMPO).toISOString();
    await aparelho.cofre.marcarEnviados(I.fazenda, [{ id, situacao: 'aceito', erro: null }], agora);
    await aparelho.cofre.marcarEnviados(I.fazenda, [{ id, situacao: 'nao_processado', erro: null }], agora);
    expect(await aparelho.situacoes()).toEqual(['aceito']);
  });
});

describe('SAA-263 · placar 8 · limpeza da fila no aparelho', () => {
  it('tira o aceito antigo, deixa o que tem foto pendente e o que não foi confirmado', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const [antigo, comFoto, parado] = [await aparelho.lancar(), await aparelho.lancar(), await aparelho.lancar()];
    await aparelho.fotografar(comFoto);
    for (const item of await aparelho.cofre.lerFila(I.fazenda)) {
      await aparelho.banco.fila.update(item.lancamento.id, {
        lancamento: { ...item.lancamento, diaFato: '2026-09-01' },
        ...(item.lancamento.id === parado
          ? {}
          : { situacao: 'aceito' as const, enviadoEm: '2026-09-01T12:00:00.000Z' }),
      });
    }
    aparelho.rede.respostas.set(parado, { situacao: 'nao_processado', erro: null });
    await aparelho.sincronizar();
    const ids = (await aparelho.cofre.lerFila(I.fazenda)).map(({ lancamento }) => lancamento.id);
    expect(ids).toEqual([comFoto, parado]);
    expect(ids).not.toContain(antigo);
  });
});

describe('SAA-263 · placar 9 · mesmo cocho duas vezes no dia', () => {
  it('com um lançamento guardado fora dos números, não grava outro no mesmo cocho', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar(distribuicao(10));
    await aparelho.cofre.guardarPacote({
      ...aparelho.rede.pacoteDeAgora(),
      suplementos: pacoteDoCampoDeTeste().suplementos.map((suplemento) => ({ ...suplemento, sacos: 2 })),
    });
    expect((await aparelho.ler()).naoRefletidos.map((item) => item.id)).toEqual([id]);
    expect(await aparelho.tentarLancar(distribuicao(1))).toEqual(falha({ codigo: 'cocho_ja_lancado_no_aparelho' }));
    expect(await aparelho.cofre.lerFila(I.fazenda)).toHaveLength(1);
  });
});

describe('SAA-263 · o que já está guardado sobrevive à atualização do aplicativo', () => {
  it('fila, foto e perfil gravados pela versão anterior continuam e sobem', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const foto = await aparelho.fotografar(id);
    await aparelho.cofreFotos.marcar(foto.id, 'falhou', { codigo: 'falha_no_servidor', campo: null });
    await aparelho.banco.fila.update(id, (linha) => {
      Reflect.deleteProperty(linha, 'autorNome');
      Reflect.deleteProperty(linha, 'enviadoEm');
    });
    await aparelho.sincronizar();
    expect(await aparelho.situacoes()).toEqual(['aceito']);
    expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 1, restantes: 0 }));
  });
});
