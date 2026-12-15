import { describe, expect, it } from 'vitest';
import { serieDaProjecao } from './projecaoDoRebanho.ts';

const PLANO = Array.from({ length: 12 }, () => 100);
const REPROJETADO = Array.from({ length: 12 }, () => 95);

describe('A6.3 · o leitor da projeção não devolve o plano no lugar do real', () => {
  it('com rebanho real abaixo do plano, o atual dos meses passados é o real e difere do original', () => {
    const serie = serieDaProjecao({
      atuais: REPROJETADO,
      originais: PLANO,
      reais: [40, 40, 38, null, null, null, null, null, null, null, null, null],
      mesAtual: 2,
      temRebanho: 'sim',
    });
    expect(serie.slice(0, 3)).toEqual([
      { mes: 'jan', atual: 40, original: 100, origem: 'real' },
      { mes: 'fev', atual: 40, original: 100, origem: 'real' },
      { mes: 'mar', atual: 38, original: 100, origem: 'real' },
    ]);
    expect(serie.some((ponto) => ponto.atual === ponto.original)).toBe(false);
    expect(serie.slice(3).every((ponto) => ponto.origem === 'reprojetado' && ponto.atual === 95)).toBe(true);
  });

  it('mês passado sem rebanho apurado fica sem base, nunca com o valor do plano', () => {
    const serie = serieDaProjecao({
      atuais: PLANO,
      originais: PLANO,
      reais: [null, 40, null, null, null, null, null, null, null, null, null, null],
      mesAtual: 1,
      temRebanho: 'sim',
    });
    expect(serie[0]).toEqual({ mes: 'jan', atual: null, original: 100, origem: 'sem-base' });
    expect(serie[1]).toEqual({ mes: 'fev', atual: 40, original: 100, origem: 'real' });
  });

  it('sem rebanho hoje, nem o futuro é reprojetado', () => {
    const serie = serieDaProjecao({
      atuais: PLANO,
      originais: PLANO,
      reais: Array.from({ length: 12 }, () => null),
      mesAtual: 5,
      temRebanho: 'nao',
    });
    expect(serie.every((ponto) => ponto.origem === 'sem-base' && ponto.atual === null)).toBe(true);
  });
});
