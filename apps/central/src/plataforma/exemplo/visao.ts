import type { LeitorVisao } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { LINHA_DO_TEMPO_DE_EXEMPLO } from './visao/linhaDoTempo.ts';
import { PBC_DE_EXEMPLO } from './visao/pbc.ts';

function emExemplo<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'exemplo' as const, ['dados']: conteudo }));
}

export const visaoDeExemplo: LeitorVisao = {
  pbc: () => emExemplo(PBC_DE_EXEMPLO),
  linhaDoTempo: () => emExemplo(LINHA_DO_TEMPO_DE_EXEMPLO),
};
