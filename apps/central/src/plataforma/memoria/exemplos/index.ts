import { exemplosDoConsultor } from './consultor.ts';
import { exemplosDaFazenda } from './fazenda.ts';
import { exemplosDaGestao } from './gestao.ts';

export { comandosDoConsultorDeExemplo } from './consultor.ts';

export const exemplosDaCentral = {
  consultor: exemplosDoConsultor,
  fazenda: exemplosDaFazenda,
  gestao: exemplosDaGestao,
};
