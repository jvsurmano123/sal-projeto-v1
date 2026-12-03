import { describe, expect, it } from 'vitest';
import { mediaPorCabeca } from './mediaDosGiros.ts';

describe('D-123 · indicadores do confinamento ponderados por cabeça', () => {
  it('pondera pelo número de cabeças de cada giro', () => {
    const giros = [
      { cabecas: 100, gmd: 1.5 },
      { cabecas: 300, gmd: 1.1 },
    ];
    expect(mediaPorCabeca(giros, (giro) => giro.gmd)).toBeCloseTo(1.2);
  });

  it('ignora giro sem valor e fica sem base quando nenhum tem', () => {
    expect(mediaPorCabeca([{ cabecas: 10, v: null }], (giro) => giro.v)).toBeNull();
    expect(
      mediaPorCabeca(
        [
          { cabecas: 10, v: null },
          { cabecas: 5, v: 2 },
        ],
        (giro) => giro.v,
      ),
    ).toBe(2);
  });
});
