import { describe, expect, it } from 'vitest';
import { fracaoDeTeste, hectaresDeTeste } from '../testes/index.ts';
import { CASAS_DECIMAIS_DOS_CASOS_DOURADOS } from '../testes/pastosDosCasosDourados.ts';
import { areaEfetiva } from './areaEfetiva.ts';

describe('D-098 · spec 0005 (3.1) · areaEfetiva = área formada × fração efetiva', () => {
  it.each([
    { pasto: 'Pasto 01', areaFormada: 6.66, fracaoEfetiva: 0.9, esperada: 5.994 },
    { pasto: 'Pasto 17', areaFormada: 19.36, fracaoEfetiva: 0.6, esperada: 11.616 },
  ])('CD-01 · $pasto: $areaFormada ha × $fracaoEfetiva = $esperada ha', ({ areaFormada, fracaoEfetiva, esperada }) => {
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
