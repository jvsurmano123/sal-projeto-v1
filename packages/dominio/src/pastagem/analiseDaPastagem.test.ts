import { describe, expect, it } from 'vitest';
import { analisarPastagens, type FaixasDaEficiencia, type PastoParaAnalise } from './analiseDaPastagem.ts';

const FAIXAS: FaixasDaEficiencia = { boa: 80, media: 60 };

function pasto(areaHa: number, areaEfetivaHa: number, infestacao: number | null): PastoParaAnalise {
  return { areaHa, areaEfetivaHa, infestacao };
}

describe('D-844 · D-043 · a análise de pastagens devolve a eficiência e os níveis do app atual, ou "sem base"', () => {
  it('com valores conhecidos devolve a eficiência de área e a faixa', () => {
    const analise = analisarPastagens([pasto(10, 9, 4), pasto(10, 9, 2)], FAIXAS);

    expect(analise.eficienciaDeArea).toBeCloseTo(90, 6);
    expect(analise.faixaDaEficiencia).toBe('boa');
  });

  it('a média de invasoras usa só os pastos avaliados e conta quantos ficaram de fora', () => {
    const analise = analisarPastagens([pasto(10, 9, 4), pasto(10, 9, 2), pasto(10, 9, null)], FAIXAS);

    expect(analise.mediaDeInfestacao).toBe(3);
    expect(analise.pastosComAvaliacao).toBe(2);
    expect(analise.pastosSemAvaliacao).toBe(1);
  });

  it('eficiência abaixo das faixas cai para média e depois baixa', () => {
    expect(analisarPastagens([pasto(10, 7, null)], FAIXAS).faixaDaEficiencia).toBe('media');
    expect(analisarPastagens([pasto(10, 5, null)], FAIXAS).faixaDaEficiencia).toBe('baixa');
  });

  it('sem avaliação nenhuma a análise é "sem base" (null), e nunca zero', () => {
    const analise = analisarPastagens([pasto(10, 9, null)], FAIXAS);

    expect(analise.mediaDeInfestacao).toBeNull();
    expect(analise.pastosComAvaliacao).toBe(0);
  });

  it('sem área total não há eficiência: devolve null em vez de dividir por zero', () => {
    const analise = analisarPastagens([pasto(0, 0, 1)], FAIXAS);

    expect(analise.eficienciaDeArea).toBeNull();
    expect(analise.faixaDaEficiencia).toBeNull();
  });
});
