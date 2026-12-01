import { describe, expect, it } from 'vitest';
import { fracaoDeTeste, hectaresDeTeste } from '../testes';
import { CASAS_DECIMAIS_DOS_CASOS_DOURADOS } from '../testes/pastosDosCasosDourados';
import { areaEfetiva } from './areaEfetiva';

describe('D-098 · spec 0005 (3.1) · areaEfetiva = área formada × fração efetiva', () => {
  it.each([
    ['Pasto 01', 6.66, 0.9, 5.994],
    ['Pasto 17', 19.36, 0.6, 11.616],
  ])('CD-01 · %s: %s ha × %s = %s ha', (_pasto, areaFormada, fracaoEfetiva, esperada) => {
    const resultado = areaEfetiva(hectaresDeTeste(areaFormada), fracaoDeTeste(fracaoEfetiva));

    expect(resultado.ok).toBe(true);
    expect(resultado.ok && resultado.valor).toBeCloseTo(esperada, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('100% efetiva devolve a própria área formada', () => {
    expect(areaEfetiva(hectaresDeTeste(19.36), fracaoDeTeste(1))).toEqual({ ok: true, valor: 19.36 });
  });

  it('0% efetiva é recusada: pasto sem área efetiva não tem suporte nem lotação por hectare', () => {
    expect(areaEfetiva(hectaresDeTeste(6.66), fracaoDeTeste(0))).toEqual({
      ok: false,
      erro: { codigo: 'area_efetiva_zerada', areaFormada: 6.66 },
    });
  });
});
