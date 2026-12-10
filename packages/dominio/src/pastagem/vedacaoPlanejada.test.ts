import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '../testes/index.ts';
import { compararVedacaoPlanejada, type PeriodoDeVedacao } from './vedacaoPlanejada.ts';

function periodo(inicio: string, fim: string): PeriodoDeVedacao {
  return { inicio: diaDeTeste(inicio), fim: diaDeTeste(fim) };
}

describe('D-953 · o consultor planeja a vedação e a fazenda executa; os dois ficam lado a lado', () => {
  it('pasto sem vedação planejada não inventa situação', () => {
    expect(compararVedacaoPlanejada(null, [])).toEqual({
      situacao: 'sem_planejamento',
      diasPlanejados: 0,
      diasRealizados: 0,
    });
  });

  it('planejada de 01/12 a 31/01 são 62 dias; sem realizado, fica em aberto', () => {
    expect(compararVedacaoPlanejada(periodo('2026-12-01', '2027-01-31'), [])).toEqual({
      situacao: 'em_aberto',
      diasPlanejados: 62,
      diasRealizados: 0,
    });
  });

  it('o realizado que cobre o planejado inteiro fecha como cumprida', () => {
    expect(
      compararVedacaoPlanejada(periodo('2026-12-01', '2027-01-31'), [periodo('2026-12-01', '2027-01-31')]),
    ).toEqual({
      situacao: 'cumprida',
      diasPlanejados: 62,
      diasRealizados: 62,
    });
  });

  it('o realizado parcial conta só os dias cobertos e fecha como parcial', () => {
    expect(
      compararVedacaoPlanejada(periodo('2026-12-01', '2027-01-31'), [periodo('2026-12-01', '2026-12-31')]),
    ).toEqual({
      situacao: 'parcial',
      diasPlanejados: 62,
      diasRealizados: 31,
    });
  });

  it('vários períodos realizados somam os dias sem contar duas vezes o dia repetido', () => {
    expect(
      compararVedacaoPlanejada(periodo('2026-12-01', '2027-01-31'), [
        periodo('2026-12-01', '2026-12-31'),
        periodo('2026-12-15', '2027-01-31'),
      ]),
    ).toEqual({ situacao: 'cumprida', diasPlanejados: 62, diasRealizados: 62 });
  });

  it('o realizado fora da janela planejada não cobre dia nenhum', () => {
    expect(
      compararVedacaoPlanejada(periodo('2026-12-01', '2027-01-31'), [periodo('2027-03-01', '2027-03-31')]),
    ).toEqual({
      situacao: 'em_aberto',
      diasPlanejados: 62,
      diasRealizados: 0,
    });
  });
});
