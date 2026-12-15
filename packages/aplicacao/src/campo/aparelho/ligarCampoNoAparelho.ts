import { criarPrepararVisitaSemDados } from './prepararVisitaSemDados.ts';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import { criarDescartarDoCampo } from './descartarDoCampo.ts';
import { criarTentarDeNovoNoCampo } from './tentarDeNovoNoCampo.ts';
import { criarCorrigirNoCampo } from './corrigirNoCampo.ts';
import {
  criarEnviarFotosDoCampo,
  criarGuardarFotoNoCampo,
  type CofreDeFotos,
  type ServidorDeFotos,
} from './fotosDoCampo.ts';
import { criarLancarNoCampo } from './lancarNoCampo.ts';
import { criarLerCampo } from './lerCampo.ts';
import type { CofreDoCampo, LeitorDeGuias, ServidorDoCampo } from './portas.ts';
import { criarAbrirCampo, criarSairDoCampo, type GuardaDoPerfil, type ServidorDoPerfil } from './sessaoDoCampo.ts';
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
};

function casosDaVisita(cofre: CofreDoCampo, ids: GeradorDeId) {
  return { prepararVisitaSemDados: criarPrepararVisitaSemDados({ cofre }), gerarId: () => ids.gerar() };
}

export function ligarCampoNoAparelho(adaptadores: AdaptadoresDoCampoNoAparelho) {
  const { cofre, servidor, cofreFotos, servidorDeFotos, guarda, perfil, relogio, ids, voz, guias, conexao } =
    adaptadores;
  return {
    abrirCampo: criarAbrirCampo({ guarda, servidor: perfil }),
    sairDoCampo: criarSairDoCampo({ guarda, servidor: perfil }),
    lerCampo: criarLerCampo({ cofre, relogio }),
    lancarNoCampo: criarLancarNoCampo({ cofre, relogio, ids }),
    sincronizarCampo: criarSincronizarCampo({ cofre, servidor, relogio }),
    descartarDoCampo: criarDescartarDoCampo({ cofre }),
    tentarDeNovoNoCampo: criarTentarDeNovoNoCampo({ cofre }),
    corrigirNoCampo: criarCorrigirNoCampo({ cofre, relogio, ids }),
    guardarFotoNoCampo: criarGuardarFotoNoCampo({ cofre: cofreFotos, relogio, ids }),
    enviarFotosDoCampo: criarEnviarFotosDoCampo({ cofreFotos, cofreCampo: cofre, servidor: servidorDeFotos }),
    lerFotosDoEvento: cofreFotos.lerDoEvento,
    lerFotosPendentes: cofreFotos.lerPendentes,
    observarFotos: cofreFotos.observar,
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
