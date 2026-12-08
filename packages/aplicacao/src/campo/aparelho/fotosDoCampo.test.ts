import { describe, expect, it } from 'vitest';
import { falha, sucesso, type FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarCofreDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarRegistrarLancamento } from '../servidor/registrarLancamento.ts';
import {
  criarEnviarFotosDoCampo,
  criarGuardarFotoNoCampo,
  type CofreDeFotos,
  type FotoPendente,
  type ServidorDeFotos,
} from './fotosDoCampo.ts';
import { criarLancarNoCampo } from './lancarNoCampo.ts';
import type { ServidorDoCampo, ResultadoDoEnvio } from './portas.ts';
import { criarSincronizarCampo } from './sincronizarCampo.ts';

const JPEG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a';

const VENDA: FatoDoCampo = {
  tipo: 'venda',
  payload: {
    loteId: I.loteGarrotes,
    linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 10 }],
    pesoVivoKg: null,
    gta: null,
  },
};

const usuario = usuarioDoCampo('capataz');

function criarCofreDeFotosEmMemoria() {
  let fotos: ReadonlyArray<FotoPendente> = [];
  const cofre: CofreDeFotos = {
    guardar: (foto) => {
      fotos = [...fotos, foto];
      return Promise.resolve();
    },
    lerDoEvento: (fazendaId, eventoId) =>
      Promise.resolve(fotos.filter((foto) => foto.fazendaId === fazendaId && foto.eventoId === eventoId)),
    lerPendentes: (fazendaId) =>
      Promise.resolve(fotos.filter((foto) => foto.fazendaId === fazendaId && foto.situacao !== 'enviada')),
    marcar: (id, situacao, erro) => {
      fotos = fotos.map((foto) => (foto.id === id ? { ...foto, situacao, erro } : foto));
      return Promise.resolve();
    },
    observar: () => () => undefined,
  };
  return { cofre, fotos: () => fotos };
}

function montar() {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  const cofreCampo = criarCofreDoCampoEmMemoria();
  const cofreFotos = criarCofreDeFotosEmMemoria();
  const registrar = criarRegistrarLancamento({
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio,
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  let rede: 'ligada' | 'caida' = 'ligada';
  const servidorCampo: ServidorDoCampo = {
    lerPacote: () => Promise.resolve(sucesso(lancamentos.pacoteAtual())),
    registrar: async (_, enviados) => {
      const resultados: ResultadoDoEnvio[] = [];
      for (const lancamento of enviados) {
        const gravado = await registrar({ usuario, aparelhoId: 'celular-a', lancamento });
        resultados.push({ id: lancamento.id, situacao: gravado.ok ? gravado.valor.situacao : 'recusado', erro: null });
      }
      return sucesso(resultados);
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
  };
  const servidorFotos: ServidorDeFotos = {
    guardarFoto: () => Promise.resolve(rede === 'ligada' ? sucesso(null) : falha({ codigo: 'sem_conexao' })),
  };
  const ids = criarGeradorDeIdEmMemoria('foto');
  const guardarFoto = criarGuardarFotoNoCampo({ cofre: cofreFotos.cofre, relogio, ids });
  const enviarFotos = criarEnviarFotosDoCampo({
    cofreFotos: cofreFotos.cofre,
    cofreCampo,
    servidor: servidorFotos,
  });
  const lancar = (fato: FatoDoCampo) =>
    criarLancarNoCampo({ cofre: cofreCampo, relogio, ids: criarGeradorDeIdEmMemoria('evento') })({
      usuario,
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      fato,
    });
  const sincronizar = () =>
    criarSincronizarCampo({ cofre: cofreCampo, servidor: servidorCampo, relogio })({
      fazendaId: I.fazenda,
    });
  return {
    cofreFotos,
    cofreCampo,
    guardarFoto,
    enviarFotos,
    lancar,
    sincronizar,
    desligarRede: () => {
      rede = 'caida';
    },
    religarRede: () => {
      rede = 'ligada';
    },
  };
}

describe('fotos do campo no aparelho', () => {
  it('guarda a foto pendente ligada ao evento', async () => {
    const { guardarFoto, cofreFotos } = montar();
    const guardada = await guardarFoto({
      fazendaId: I.fazenda,
      eventoId: '01900000-0000-7000-9000-0000000000aa',
      jpegBase64: JPEG,
      latitude: -20.5,
      longitude: -47.2,
      precisaoM: 12,
    });
    expect(guardada.ok).toBe(true);
    expect(cofreFotos.fotos()).toHaveLength(1);
    expect(cofreFotos.fotos()[0]).toMatchObject({ situacao: 'aguardando_envio', erro: null, precisaoM: 12 });
  });

  it('só envia a foto depois que o evento é aceito', async () => {
    const { guardarFoto, enviarFotos, lancar, sincronizar, cofreCampo } = montar();
    await sincronizar();
    const lancado = await lancar(VENDA);
    if (!lancado.ok) throw new Error(lancado.erro.codigo);
    await guardarFoto({
      fazendaId: I.fazenda,
      eventoId: lancado.valor.id,
      jpegBase64: JPEG,
      latitude: null,
      longitude: null,
      precisaoM: null,
    });
    expect(await enviarFotos({ fazendaId: I.fazenda })).toEqual(sucesso({ enviadas: 0, restantes: 1 }));
    expect((await cofreCampo.lerFila(I.fazenda))[0]?.situacao).toBe('aguardando_envio');
    await sincronizar();
    expect(await enviarFotos({ fazendaId: I.fazenda })).toEqual(sucesso({ enviadas: 1, restantes: 0 }));
  });

  it('mantém a foto para tentar de novo quando a conexão cai', async () => {
    const { guardarFoto, enviarFotos, lancar, sincronizar, desligarRede, religarRede, cofreFotos } = montar();
    await sincronizar();
    const lancado = await lancar(VENDA);
    if (!lancado.ok) throw new Error(lancado.erro.codigo);
    await guardarFoto({
      fazendaId: I.fazenda,
      eventoId: lancado.valor.id,
      jpegBase64: JPEG,
      latitude: null,
      longitude: null,
      precisaoM: null,
    });
    await sincronizar();
    desligarRede();
    expect(await enviarFotos({ fazendaId: I.fazenda })).toEqual(falha({ codigo: 'sem_conexao' }));
    expect(cofreFotos.fotos()[0]?.situacao).toBe('falhou');
    religarRede();
    expect(await enviarFotos({ fazendaId: I.fazenda })).toEqual(sucesso({ enviadas: 1, restantes: 0 }));
  });

  it('não envia a foto de um evento recusado', async () => {
    const { guardarFoto, enviarFotos, lancar, sincronizar, cofreCampo } = montar();
    await sincronizar();
    const lancado = await lancar(VENDA);
    if (!lancado.ok) throw new Error(lancado.erro.codigo);
    await guardarFoto({
      fazendaId: I.fazenda,
      eventoId: lancado.valor.id,
      jpegBase64: JPEG,
      latitude: null,
      longitude: null,
      precisaoM: null,
    });
    await sincronizar();
    await cofreCampo.marcar([
      { id: lancado.valor.id, situacao: 'recusado', erro: null, enviadoEm: new Date(AGORA_NO_CAMPO).toISOString() },
    ]);
    expect(await enviarFotos({ fazendaId: I.fazenda })).toEqual(sucesso({ enviadas: 0, restantes: 1 }));
  });
});
