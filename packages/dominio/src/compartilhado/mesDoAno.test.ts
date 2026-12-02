import { describe, expect, it } from 'vitest';
import { criarMesDoAno } from './mesDoAno.ts';

describe('D-919 · spec 0006 (F-01) · MesDoAno vai de 1 (janeiro) a 12 (dezembro)', () => {
  it.each([1, 11, 12])('aceita o mês %s', (informado) => {
    expect(criarMesDoAno(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([
    ['zero', 0],
    ['mês 13', 13],
    ['fracionado', 10.5],
    ['negativo', -1],
    ['NaN', Number.NaN],
  ])('recusa %s', (_caso, informado) => {
    expect(criarMesDoAno(informado)).toEqual({ ok: false, erro: { codigo: 'mes_do_ano_invalido', informado } });
  });
});
