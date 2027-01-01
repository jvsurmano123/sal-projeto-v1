import { somaDaFormulaConfere } from '@central/dominio';
import type { LinhaDaFormula } from '../tiposDaFormula.ts';
import { somar } from './formatar.ts';

const QUILOS_POR_TONELADA = 1000;

export const inclusaoDaLinha = (linha: LinhaDaFormula) => linha.kgPorT / QUILOS_POR_TONELADA;

export function totalDaFormula(linhas: readonly LinhaDaFormula[]) {
  return {
    totalKg: somar(linhas.map((linha) => linha.kgPorT)),
    confere: somaDaFormulaConfere(linhas.map(inclusaoDaLinha)),
  };
}
