import type { LeitorNutricao } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { CONFINAMENTO_DE_EXEMPLO } from './nutricao/confinamento.ts';
import { DIETA_DE_EXEMPLO } from './nutricao/dieta.ts';
import { FECHAMENTO_DE_EXEMPLO } from './nutricao/fechamento.ts';
import { FORMULAS_DE_EXEMPLO } from './nutricao/formulas.ts';

function emExemplo<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'exemplo' as const, ['dados']: conteudo }));
}

export const nutricaoDeExemplo: LeitorNutricao = {
  fechamento: () => emExemplo(FECHAMENTO_DE_EXEMPLO),
  formulas: () => emExemplo(FORMULAS_DE_EXEMPLO),
  dietaPlanejada: () => emExemplo(DIETA_DE_EXEMPLO),
  confinamento: () => emExemplo(CONFINAMENTO_DE_EXEMPLO),
};
