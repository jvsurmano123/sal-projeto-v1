import { exemplosDoAcesso } from './acesso.ts';
import { exemplosDoConsultor } from './consultor.ts';
import { exemplosDaFazenda } from './fazenda.ts';
import { exemplosDaGestao } from './gestao.ts';
import { exemplosDosPadroes } from './padroes.ts';

export { comandosDoConsultorDeExemplo } from './consultor.ts';

export const exemplosDaCentral = {
  acesso: exemplosDoAcesso,
  consultor: exemplosDoConsultor,
  fazenda: exemplosDaFazenda,
  gestao: exemplosDaGestao,
  padroes: exemplosDosPadroes,
};
