import { describe, expect, it } from 'vitest';
import { areaDoPoligono, type PontoDoPoligono } from './areaDoPoligono.ts';

const LADO_DE_100_METROS = 100 / 111_320;

function retangulo(latitude: number, longitude: number, ladoEmGraus: number): ReadonlyArray<PontoDoPoligono> {
  return [
    [latitude, longitude],
    [latitude, longitude + ladoEmGraus],
    [latitude + ladoEmGraus, longitude + ladoEmGraus],
    [latitude + ladoEmGraus, longitude],
  ];
}

describe('D-204 · a área calculada vem do polígono, em hectares', () => {
  it('um quadrado de 100 m × 100 m na linha do Equador tem 1 ha', () => {
    const area = areaDoPoligono(retangulo(0, 0, LADO_DE_100_METROS));

    expect(area.ok).toBe(true);
    expect(area.ok && area.valor).toBeCloseTo(1, 6);
  });

  it('a ordem dos vértices não muda a área (a área é sempre positiva)', () => {
    const horario = retangulo(0, 0, LADO_DE_100_METROS);
    const antiHorario = [...horario].reverse();

    const primeira = areaDoPoligono(horario);
    const segunda = areaDoPoligono(antiHorario);

    expect(primeira.ok && segunda.ok).toBe(true);
    expect(primeira.ok && segunda.ok && Math.abs(primeira.valor - segunda.valor)).toBeLessThan(1e-9);
  });

  it('um retângulo de 200 m × 50 m tem 1 ha', () => {
    const altura = 50 / 111_320;
    const largura = 200 / 111_320;
    const area = areaDoPoligono([
      [0, 0],
      [0, largura],
      [altura, largura],
      [altura, 0],
    ]);

    expect(area.ok && area.valor).toBeCloseTo(1, 6);
  });

  it('menos de três pontos não forma polígono', () => {
    expect(
      areaDoPoligono([
        [0, 0],
        [0, 1],
      ]),
    ).toEqual({
      ok: false,
      erro: { codigo: 'poligono_com_menos_de_tres_pontos', pontos: 2 },
    });
  });

  it('três pontos alinhados não formam área', () => {
    expect(
      areaDoPoligono([
        [0, 0],
        [0, 1],
        [0, 2],
      ]),
    ).toEqual({ ok: false, erro: { codigo: 'poligono_sem_area' } });
  });
});
