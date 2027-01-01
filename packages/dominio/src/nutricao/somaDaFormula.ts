const SOMA_DA_FORMULA = 1;
const TOLERANCIA_DA_SOMA = 1e-9;

export function somaDaFormulaConfere(inclusoes: ReadonlyArray<number>): boolean {
  const soma = inclusoes.reduce((total, inclusao) => total + inclusao, 0);
  return Math.abs(soma - SOMA_DA_FORMULA) <= TOLERANCIA_DA_SOMA;
}
