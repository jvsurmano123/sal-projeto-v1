import { describe, expect, it } from 'vitest';
import {
  ehTipoDaBuscaNaCentral,
  TAMANHO_DA_PAGINA_DA_BUSCA,
  termoDaBuscaNaCentral,
  TIPOS_DA_BUSCA_NA_CENTRAL,
} from './buscaNaCentral.ts';

describe('D-658 · busca global da Central', () => {
  it('cobre cliente, fazenda, lote, pasto, entrega e documento', () => {
    expect(TIPOS_DA_BUSCA_NA_CENTRAL).toEqual(['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento']);
    expect(ehTipoDaBuscaNaCentral('entrega')).toBe(true);
    expect(ehTipoDaBuscaNaCentral('usuario')).toBe(false);
  });

  it('só busca com pelo menos 2 caracteres, sem espaço sobrando', () => {
    expect(termoDaBuscaNaCentral(' a ')).toBeNull();
    expect(termoDaBuscaNaCentral('')).toBeNull();
    expect(termoDaBuscaNaCentral('  lote   aroeira ')).toBe('lote aroeira');
  });

  it('corta o termo em 80 caracteres, o máximo que o servidor aceita', () => {
    expect(termoDaBuscaNaCentral('x'.repeat(120))).toHaveLength(80);
  });

  it('a página da busca cabe no limite de 50 do servidor', () => {
    expect(TAMANHO_DA_PAGINA_DA_BUSCA).toBeGreaterThan(0);
    expect(TAMANHO_DA_PAGINA_DA_BUSCA).toBeLessThanOrEqual(50);
  });
});
