import { describe, expect, it } from 'vitest';
import { calcularAreaDoPoligono, type GeometriaDeArea } from './areaDoPoligono.ts';

const QUADRADO_DE_UM_CENTESIMO: GeometriaDeArea = {
  type: 'Polygon',
  coordinates: [
    [
      [0, 0],
      [0.01, 0],
      [0.01, 0.01],
      [0, 0.01],
      [0, 0],
    ],
  ],
};

const EXTERNO_COM_BURACO: GeometriaDeArea = {
  type: 'Polygon',
  coordinates: [
    [
      [0, 0],
      [0.02, 0],
      [0.02, 0.02],
      [0, 0.02],
      [0, 0],
    ],
    [
      [0.005, 0.005],
      [0.015, 0.005],
      [0.015, 0.015],
      [0.005, 0.015],
      [0.005, 0.005],
    ],
  ],
};

const DOIS_POLIGONOS: GeometriaDeArea = {
  type: 'MultiPolygon',
  coordinates: [QUADRADO_DE_UM_CENTESIMO.coordinates, QUADRADO_DE_UM_CENTESIMO.coordinates],
};

describe('D-204 · área calculada do polígono do pasto', () => {
  it('converte um quadrado de 0,01 grau no equador em hectares', () => {
    const area = calcularAreaDoPoligono(QUADRADO_DE_UM_CENTESIMO);

    expect(area.ok).toBe(true);
    expect(area.ok ? area.valor : 0).toBeCloseTo(123.92, 1);
  });

  it('desconta o buraco do polígono', () => {
    const area = calcularAreaDoPoligono(EXTERNO_COM_BURACO);

    expect(area.ok).toBe(true);
    expect(area.ok ? area.valor : 0).toBeCloseTo(371.76, 1);
  });

  it('soma as partes de um multipolígono', () => {
    const area = calcularAreaDoPoligono(DOIS_POLIGONOS);

    expect(area.ok).toBe(true);
    expect(area.ok ? area.valor : 0).toBeCloseTo(247.84, 1);
  });

  it('recusa anel com menos de quatro pontos', () => {
    const area = calcularAreaDoPoligono({
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [0.01, 0],
          [0.01, 0.01],
        ],
      ],
    });

    expect(area).toEqual({ ok: false, erro: { codigo: 'anel_invalido' } });
  });

  it('recusa polígono sem área, como quatro pontos repetidos', () => {
    const area = calcularAreaDoPoligono({
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
        ],
      ],
    });

    expect(area).toEqual({ ok: false, erro: { codigo: 'poligono_sem_area' } });
  });
});
