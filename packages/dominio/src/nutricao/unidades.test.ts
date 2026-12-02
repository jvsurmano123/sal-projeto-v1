import { describe, expect, it } from 'vitest';
import { mesDoAnoDeTeste } from '../testes/index.ts';
import { diasDoMes } from './diasDoMes.ts';
import { criarGramasPorCabecaDia } from './gramasPorCabecaDia.ts';
import { criarQuilos } from './quilos.ts';
import { criarPesoDoSaco, criarSacos } from './sacos.ts';

describe('D-081 · spec 0006 (R-01, P-08) · GramasPorCabecaDia é inteiro de 1 a 5.000', () => {
  it.each([1, 100, 5000])('aceita %s g/cab/dia', (informado) => {
    expect(criarGramasPorCabecaDia(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([
    ['PAN-09: zero', 0],
    ['PAN-09: 5.001', 5001],
    ['PAN-09: 12,5', 12.5],
    ['negativo', -100],
    ['NaN', Number.NaN],
  ])('recusa %s', (_caso, informado) => {
    expect(criarGramasPorCabecaDia(informado)).toEqual({
      ok: false,
      erro: { codigo: 'gramas_por_cabeca_dia_invalidas', informado },
    });
  });
});

describe('ENG-021 · Quilos de suplemento nunca são negativos', () => {
  it.each([0, 775, 1221.4])('aceita %s kg', (informado) => {
    expect(criarQuilos(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('recusa %s kg', (informado) => {
    expect(criarQuilos(informado)).toEqual({ ok: false, erro: { codigo: 'quilos_invalidos', informado } });
  });
});

describe('D-901 · issue 201 · Sacos são contados em inteiros maiores que zero', () => {
  it.each([1, 49])('aceita %s sacos', (informado) => {
    expect(criarSacos(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each([0, -3, 4.3, Number.NaN])('recusa %s sacos com sacos_invalidos', (informado) => {
    expect(criarSacos(informado)).toEqual({ ok: false, erro: { codigo: 'sacos_invalidos', informado } });
  });
});

describe('D-905 · peso do saco vem da Embalagem e é maior que zero', () => {
  it.each([25, 30, 12.5])('aceita saco de %s kg', (informado) => {
    expect(criarPesoDoSaco(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each([0, -25, Number.NaN])('recusa saco de %s kg', (informado) => {
    expect(criarPesoDoSaco(informado)).toEqual({ ok: false, erro: { codigo: 'peso_do_saco_invalido', informado } });
  });
});

describe('spec 0006 (P-06) · dias do mês pelo calendário do ano do PAN', () => {
  it.each<[number, number, number]>([
    [2027, 1, 31],
    [2027, 2, 28],
    [2027, 4, 30],
    [2027, 12, 31],
    [2028, 2, 29],
    [2100, 2, 28],
    [2000, 2, 29],
  ])('%s, mês %s, tem %s dias', (ano, mes, dias) => {
    expect(diasDoMes(ano, mesDoAnoDeTeste(mes))).toBe(dias);
  });
});
