import { describe, expect, it } from 'vitest';
import { insumoEntraNaFormula } from './formula.ts';
import { somaDaFormulaConfere } from './somaDaFormula.ts';

describe('SAA-92 · a soma da fórmula tem uma regra só', () => {
  it('aceita o ruído do ponto flutuante', () => {
    expect(somaDaFormulaConfere([0.5123, 0.4874, 0.0003])).toBe(true);
    expect(somaDaFormulaConfere([0.1, 0.2, 0.7])).toBe(true);
  });

  it('recusa a diferença acima de 1e-9', () => {
    expect(somaDaFormulaConfere([0.6, 0.4 + 2e-9])).toBe(false);
    expect(somaDaFormulaConfere([0.6, 0.3])).toBe(false);
    expect(somaDaFormulaConfere([])).toBe(false);
  });
});

describe('SAA-93 · tipos de insumo que entram na fórmula', () => {
  it.each([
    ['nucleo', true],
    ['ingrediente', true],
    ['dieta', true],
    ['sanidade', false],
    ['pastagem', false],
  ])('%s: %s', (tipo, entra) => {
    expect(insumoEntraNaFormula(tipo)).toBe(entra);
  });
});
