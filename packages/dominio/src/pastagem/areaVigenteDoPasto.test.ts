import { describe, expect, it } from 'vitest';
import { hectaresDeTeste } from '../testes/index.ts';
import { areaVigenteDoPasto } from './areaVigenteDoPasto.ts';

describe('D-204 · a área que vale é a oficial ou a calculada, conforme a marca', () => {
  it('vale a calculada quando o pasto foi criado pelo polígono', () => {
    expect(
      areaVigenteDoPasto({
        areaOficial: hectaresDeTeste(120),
        areaCalculada: hectaresDeTeste(118.5),
        valeACalculada: true,
      }),
    ).toBe(118.5);
  });

  it('vale a oficial quando o consultor informou a área oficial', () => {
    expect(
      areaVigenteDoPasto({
        areaOficial: hectaresDeTeste(120),
        areaCalculada: hectaresDeTeste(118.5),
        valeACalculada: false,
      }),
    ).toBe(120);
  });

  it('cai para a que existe quando a outra está vazia', () => {
    expect(
      areaVigenteDoPasto({ areaOficial: null, areaCalculada: hectaresDeTeste(118.5), valeACalculada: false }),
    ).toBe(118.5);
    expect(areaVigenteDoPasto({ areaOficial: hectaresDeTeste(120), areaCalculada: null, valeACalculada: true })).toBe(
      120,
    );
    expect(areaVigenteDoPasto({ areaOficial: null, areaCalculada: null, valeACalculada: false })).toBeNull();
  });
});
