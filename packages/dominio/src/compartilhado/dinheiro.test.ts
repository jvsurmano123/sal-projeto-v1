import { describe, expect, it } from 'vitest';
import { criarReaisPorKg } from './dinheiro.ts';

describe('ENG-021 · spec 0006 (P-04) · ReaisPorKg é o preço em R$/kg, nunca negativo', () => {
  it.each([0, 2.8, 6.5])('aceita R$ %s/kg', (informado) => {
    expect(criarReaisPorKg(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([
    ['negativo', -0.01],
    ['infinito', Number.POSITIVE_INFINITY],
    ['NaN', Number.NaN],
  ])('recusa %s', (_caso, informado) => {
    expect(criarReaisPorKg(informado)).toEqual({ ok: false, erro: { codigo: 'reais_por_kg_invalido', informado } });
  });
});
