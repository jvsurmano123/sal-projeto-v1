import {
  criarLancarEstoqueDoEscritorio,
  criarLerEstoqueDoEscritorio,
  type GeradorDeId,
  type Relogio,
  type ServidorDoCampo,
} from '@central/aplicacao';
import { falha } from '@central/dominio';

export type AdaptadoresDoEstoqueDoEscritorio = {
  readonly servidorDoCampo?: ServidorDoCampo;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

function semConexaoComOServidor() {
  return Promise.resolve(falha({ codigo: 'sem_conexao' as const }));
}

export const servidorDoCampoIndisponivel: ServidorDoCampo = {
  lerPacote: semConexaoComOServidor,
  lerSituacoes: semConexaoComOServidor,
  registrar: semConexaoComOServidor,
  decidir: semConexaoComOServidor,
  fichaDaBatida: semConexaoComOServidor,
};

export function ligarEstoqueDoEscritorio({
  servidorDoCampo = servidorDoCampoIndisponivel,
  relogio,
  ids,
}: AdaptadoresDoEstoqueDoEscritorio) {
  return {
    lerEstoqueDoEscritorio: criarLerEstoqueDoEscritorio({ servidor: servidorDoCampo }),
    lancarEstoqueDoEscritorio: criarLancarEstoqueDoEscritorio({ servidor: servidorDoCampo, relogio, ids }),
  };
}
