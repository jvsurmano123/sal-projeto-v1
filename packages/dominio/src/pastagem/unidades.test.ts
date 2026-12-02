import { describe, expect, it } from 'vitest';
import { kgPvPorHaDeTeste } from '../testes/index.ts';
import { criarEpoca } from './epoca.ts';
import { criarKgMsPorHa } from './kgMsPorHa.ts';
import { criarKgPvPorHa } from './kgPvPorHa.ts';
import { criarUaPorHectare, paraUaPorHectare } from './uaPorHectare.ts';

const CASAS_DECIMAIS_DOS_CASOS_DOURADOS = 6;
const CD_15_CABECAS = 447;
const CD_15_PESO_MEDIO_KG = 325.0872483221477;
const CD_15_AREA_EFETIVA_HA = 323.695;

const VALORES_QUE_NAO_SAO_NUMERO: [string, number][] = [
  ['NaN', Number.NaN],
  ['infinito', Number.POSITIVE_INFINITY],
  ['infinito negativo', Number.NEGATIVE_INFINITY],
];

describe('D-911 · ENG-021 · spec 0005 (7.1) · KgMsPorHa é maior ou igual a zero', () => {
  it.each([0, 6500, 11000])('aceita %s kg MS/ha', (informado) => {
    expect(criarKgMsPorHa(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([['negativo', -1], ...VALORES_QUE_NAO_SAO_NUMERO])('recusa %s', (_caso, informado) => {
    expect(criarKgMsPorHa(informado)).toEqual({ ok: false, erro: { codigo: 'kg_ms_por_ha_invalido', informado } });
  });
});

describe('D-911 · ENG-021 · spec 0005 (7.1) · KgPvPorHa é maior ou igual a zero', () => {
  it.each([0, 448.922597, 604.651])('aceita %s kg PV/ha', (informado) => {
    expect(criarKgPvPorHa(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([['negativo', -0.5], ...VALORES_QUE_NAO_SAO_NUMERO])('recusa %s', (_caso, informado) => {
    expect(criarKgPvPorHa(informado)).toEqual({ ok: false, erro: { codigo: 'kg_pv_por_ha_invalido', informado } });
  });
});

describe('D-141 · ENG-021 · UaPorHectare é maior ou igual a zero', () => {
  it.each([0, 0.997606, 1.212004])('aceita %s UA/ha', (informado) => {
    expect(criarUaPorHectare(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([['negativo', -0.1], ...VALORES_QUE_NAO_SAO_NUMERO])('recusa %s', (_caso, informado) => {
    expect(criarUaPorHectare(informado)).toEqual({
      ok: false,
      erro: { codigo: 'ua_por_hectare_invalida', informado },
    });
  });
});

describe('D-140 · CD-15 · KgPvPorHa vira UaPorHectare dividindo por 450 kg', () => {
  it('CD-15 · 448,92 kg PV/ha da fazenda = 0,998 UA/ha', () => {
    expect(paraUaPorHectare(kgPvPorHaDeTeste(448.922597))).toBeCloseTo(0.997606, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('CD-15 · 447 cab × 325,087 kg ÷ 323,695 ha de área efetiva = 0,998 UA/ha', () => {
    const pesoVivoPorHectare = (CD_15_CABECAS * CD_15_PESO_MEDIO_KG) / CD_15_AREA_EFETIVA_HA;

    expect(paraUaPorHectare(kgPvPorHaDeTeste(pesoVivoPorHectare))).toBeCloseTo(
      0.997606,
      CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
    );
  });

  it('450 kg PV/ha é exatamente 1 UA/ha', () => {
    expect(paraUaPorHectare(kgPvPorHaDeTeste(450))).toBe(1);
  });

  it('pasto sem gado (0 kg PV/ha) é 0 UA/ha', () => {
    expect(paraUaPorHectare(kgPvPorHaDeTeste(0))).toBe(0);
  });
});

describe('D-911 · Epoca é águas ou seca', () => {
  it.each(['aguas', 'seca'])('aceita %s', (informado) => {
    expect(criarEpoca(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, string]>([
    ['o texto com acento e maiúscula da planilha', 'Águas'],
    ['maiúscula', 'Seca'],
    ['mês em vez de época', 'outubro'],
    ['texto vazio', ''],
  ])('recusa %s', (_caso, informado) => {
    expect(criarEpoca(informado)).toEqual({ ok: false, erro: { codigo: 'epoca_invalida', informado } });
  });
});
