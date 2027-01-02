import { criarPrepararVisitaSemDados } from './prepararVisitaSemDados.ts';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import { criarDescartarDoCampo } from './descartarDoCampo.ts';
import { criarTentarDeNovoNoCampo } from './tentarDeNovoNoCampo.ts';
import { criarCorrigirNoCampo } from './corrigirNoCampo.ts';
import { criarEnviarFotosDoCampo } from './enviarFotosDoCampo.ts';
import { criarFicarSemAFoto } from './ficarSemAFoto.ts';
import {
  criarGuardarFotoNoCampo,
  criarLerFotosDoCampo,
  criarTrocarFotoNoCampo,
  type CofreDeFotos,
  type ServidorDeFotos,
} from './fotosDoCampo.ts';
import { criarLancarNoCampo } from './lancarNoCampo.ts';
import { criarLerCampo } from './lerCampo.ts';
import type { CofreDoCampo, LeitorDeGuias, ServidorDoCampo } from './portas.ts';
import {
  criarAbrirCampo,
  criarGarantirRegistroDoAparelho,
  criarLerRegistroDoAparelho,
  criarRegistrarAparelhoDoCampo,
  criarSairDoCampo,
  type Espera,
  type GuardaDoPerfil,
  type ServidorDoPerfil,
} from './sessaoDoCampo.ts';
import { criarSincronizarCampo } from './sincronizarCampo.ts';

export type RascunhoDaVoz = {
  readonly transcricao: string;
  readonly campos: Readonly<Record<string, string>>;
  readonly exemplo: boolean;
};

export type AudioDaVoz = {
  readonly id: string;
  readonly duracaoEmSegundos: number;
  readonly gravadoEm: string;
};

export type RascunhoTranscrito = { readonly audio: AudioDaVoz; readonly rascunho: RascunhoDaVoz };

export type TranscritorDaVoz = {
  readonly comecar?: () => Promise<boolean>;
  readonly parar?: (fazendaId: string, duracaoEmSegundos: number) => Promise<AudioDaVoz | null>;
  readonly transcreverPendentes?: (fazendaId: string, tela: string) => Promise<ReadonlyArray<RascunhoTranscrito>>;
  readonly transcrever: (tela: string, duracaoEmSegundos: number) => Promise<RascunhoDaVoz>;
};

export type ConexaoDoAparelho = {
  readonly estaOnline: () => boolean;
  readonly estaEmWifi: () => boolean;
  readonly observar: (aoMudar: () => void) => () => void;
};

export type AdaptadoresDoCampoNoAparelho = {
  readonly cofre: CofreDoCampo;
  readonly servidor: ServidorDoCampo;
  readonly cofreFotos: CofreDeFotos;
  readonly servidorDeFotos: ServidorDeFotos;
  readonly guarda: GuardaDoPerfil;
  readonly perfil: ServidorDoPerfil;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
  readonly voz: TranscritorDaVoz;
  readonly guias: LeitorDeGuias;
  readonly conexao: ConexaoDoAparelho;
  readonly esperar?: Espera;
};

function casosDaVisita(cofre: CofreDoCampo, ids: GeradorDeId) {
  return { prepararVisitaSemDados: criarPrepararVisitaSemDados({ cofre }), gerarId: () => ids.gerar() };
}

const esperarNoAparelho: Espera = (milissegundos) =>
  new Promise((resolver) => {
    setTimeout(resolver, milissegundos);
  });

function casosDaSessao({
  guarda,
  perfil: servidor,
  esperar = esperarNoAparelho,
}: Pick<AdaptadoresDoCampoNoAparelho, 'guarda' | 'perfil' | 'esperar'>) {
  const registrarAparelhoDoCampo = criarRegistrarAparelhoDoCampo({ guarda, servidor, esperar });
  return {
    abrirCampo: criarAbrirCampo({ guarda, servidor, registrarAparelho: registrarAparelhoDoCampo }),
    sairDoCampo: criarSairDoCampo({ guarda, servidor }),
    registrarAparelhoDoCampo,
    garantirRegistroDoAparelho: criarGarantirRegistroDoAparelho({
      guarda,
      registrarAparelho: registrarAparelhoDoCampo,
    }),
    lerRegistroDoAparelho: criarLerRegistroDoAparelho({ guarda }),
    observarRegistroDoAparelho: guarda.observar,
  };
}

function casosDasFotos({
  cofre: cofreCampo,
  cofreFotos,
  servidorDeFotos: servidor,
  relogio,
  ids,
}: Pick<AdaptadoresDoCampoNoAparelho, 'cofre' | 'cofreFotos' | 'servidorDeFotos' | 'relogio' | 'ids'>) {
  return {
    trocarFotoNoCampo: criarTrocarFotoNoCampo({ cofre: cofreFotos, relogio, ids }),
    completarLocalizacaoDaFoto: cofreFotos.completarLocalizacao,
    lerFotosDoCampo: criarLerFotosDoCampo({ cofreFotos, cofreCampo }),
    guardarFotoNoCampo: criarGuardarFotoNoCampo({ cofre: cofreFotos, relogio, ids }),
    enviarFotosDoCampo: criarEnviarFotosDoCampo({ cofreFotos, cofreCampo, servidor, relogio, ids }),
    lerFotosDoEvento: cofreFotos.lerDoEvento,
    observarFotos: cofreFotos.observar,
  };
}

export function ligarCampoNoAparelho(adaptadores: AdaptadoresDoCampoNoAparelho) {
  const { cofre, servidor, relogio, ids, voz, guias, conexao } = adaptadores;
  return {
    ...casosDaSessao(adaptadores),
    lerCampo: criarLerCampo({ cofre, relogio }),
    lancarNoCampo: criarLancarNoCampo({ cofre, relogio, ids }),
    ficarSemAFoto: criarFicarSemAFoto({ cofre, cofreFotos: adaptadores.cofreFotos, relogio, ids }),
    sincronizarCampo: criarSincronizarCampo({ cofre, servidor, relogio }),
    descartarDoCampo: criarDescartarDoCampo({ cofre }),
    tentarDeNovoNoCampo: criarTentarDeNovoNoCampo({ cofre }),
    corrigirNoCampo: criarCorrigirNoCampo({ cofre, relogio, ids }),
    ...casosDasFotos(adaptadores),
    observarCampo: cofre.observar,
    decidirLancamentoNoServidor: servidor.decidir,
    baixarFichaDaBatida: servidor.fichaDaBatida,
    comecarGravacao: voz.comecar ?? (() => Promise.resolve(false)),
    pararGravacao: voz.parar ?? (() => Promise.resolve(null)),
    transcreverPendentes: voz.transcreverPendentes ?? (() => Promise.resolve([])),
    transcreverVoz: voz.transcrever,
    lerGuiasDoCampo: guias.lerGuias,
    conexao,
    agora: () => relogio.agora(),
    ...casosDaVisita(cofre, ids),
  };
}

export type CasosDeUsoDoCampo = ReturnType<typeof ligarCampoNoAparelho>;
