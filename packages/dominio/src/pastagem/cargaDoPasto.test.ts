import { describe, expect, it } from 'vitest';
import { cabecasDeTeste, hectaresDeTeste, kgPvPorHaDeTeste, pesoMedioDeTeste } from '../testes/index.ts';
import {
  CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
  SUPORTE_DO_PASTO_01,
  SUPORTE_DO_PASTO_17,
} from '../testes/pastosDosCasosDourados.ts';
import { cargaDoPasto, saldoEmCabecas, suporteEmCabecas } from './cargaDoPasto.ts';

const PESO_DO_PASTO_01 = pesoMedioDeTeste(325.7260273972603, 'pesagem');
const AREA_EFETIVA_DO_PASTO_01 = hectaresDeTeste(5.994000000000001);

describe('spec 0005 (3.3) · cargaDoPasto: cabeças × peso médio ÷ área efetiva, em kg PV/ha', () => {
  it('CD-08 · 126 cab × 325,726 kg ÷ 5,994 ha = 6.847,09 kg PV/ha', () => {
    const carga = cargaDoPasto({
      cabecas: cabecasDeTeste(126),
      pesoMedio: PESO_DO_PASTO_01,
      areaEfetiva: AREA_EFETIVA_DO_PASTO_01,
    });

    expect(carga.kgPvPorHa).toBeCloseTo(6847.093669, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(carga.origem).toBe('pesagem');
  });

  it('pasto sem cabeças tem carga zero', () => {
    expect(
      cargaDoPasto({ cabecas: cabecasDeTeste(0), pesoMedio: PESO_DO_PASTO_01, areaEfetiva: AREA_EFETIVA_DO_PASTO_01 }),
    ).toEqual({ kgPvPorHa: 0, origem: 'pesagem' });
  });
});

describe('D-043 · carga com peso estimado sai marcada "≈ estimado"', () => {
  it('8 vacas com cria de peso estimado em 296 kg no Pasto 24 dão carga estimada', () => {
    const carga = cargaDoPasto({
      cabecas: cabecasDeTeste(8),
      pesoMedio: pesoMedioDeTeste(296, 'estimado'),
      areaEfetiva: hectaresDeTeste(2.55),
    });

    expect(carga.origem).toBe('estimado');
    expect(carga.kgPvPorHa).toBeCloseTo(928.627451, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });
});

describe('spec 0005 (3.4) · suporteEmCabecas usa o peso do próprio lote, não o da fazenda', () => {
  it.each([
    { caso: 'CD-13 · Pasto 24 na seca, 8 vacas de 296 kg em 2,55 ha', area: 2.55, quilos: 296, esperado: 3.205531 },
    {
      caso: 'CD-14 · Pasto 35 na seca, 87 bois de 400 kg em 15,972 ha',
      area: 15.972,
      quilos: 400,
      esperado: 14.857674,
    },
  ])('$caso: suporte de $esperado cab', ({ area, quilos, esperado }) => {
    const suporte = suporteEmCabecas({
      suporte: SUPORTE_DO_PASTO_17.naSeca,
      areaEfetiva: hectaresDeTeste(area),
      pesoMedio: pesoMedioDeTeste(quilos, 'pesagem'),
    });

    expect(suporte.cabecas).toBeCloseTo(esperado, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(suporte.origem).toBe('pesagem');
  });

  it('CD-28 com o peso do lote · 600 × 5,994 ÷ 325,726 = 11,041 cab nas águas', () => {
    const suporte = suporteEmCabecas({
      suporte: SUPORTE_DO_PASTO_01.nasAguas,
      areaEfetiva: AREA_EFETIVA_DO_PASTO_01,
      pesoMedio: PESO_DO_PASTO_01,
    });

    expect(suporte.cabecas).toBeCloseTo(11.041181, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('CD-10 · a mesma conta com o peso da fazenda (325,087 kg) reproduz os 11,149 cab da planilha', () => {
    const suporte = suporteEmCabecas({
      suporte: SUPORTE_DO_PASTO_01.naSeca,
      areaEfetiva: AREA_EFETIVA_DO_PASTO_01,
      pesoMedio: pesoMedioDeTeste(325.0872483221477, 'pesagem'),
    });

    expect(suporte.cabecas).toBeCloseTo(11.148635, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('D-043 · suporte em cabeças com peso estimado sai estimado', () => {
    const suporte = suporteEmCabecas({
      suporte: SUPORTE_DO_PASTO_01.naSeca,
      areaEfetiva: AREA_EFETIVA_DO_PASTO_01,
      pesoMedio: pesoMedioDeTeste(325.7260273972603, 'estimado'),
    });

    expect(suporte.origem).toBe('estimado');
  });
});

describe('spec 0005 (3.4) · saldoEmCabecas: (suporte − carga) × área efetiva ÷ peso do lote', () => {
  it('CD-12 · Pasto 01 na seca: (604,651 − 6.847,09) × 5,994 ÷ 325,726 = −114,87 cab', () => {
    const saldo = saldoEmCabecas({
      suporte: SUPORTE_DO_PASTO_01.naSeca,
      carga: { kgPvPorHa: kgPvPorHaDeTeste(6847.093669011477), origem: 'pesagem' },
      areaEfetiva: AREA_EFETIVA_DO_PASTO_01,
      pesoMedio: PESO_DO_PASTO_01,
    });

    expect(saldo.cabecas).toBeCloseTo(-114.873229, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(saldo.origem).toBe('pesagem');
  });

  it.each([
    { caso: 'CD-13 · Pasto 24: 8 cab de 296 kg em 2,55 ha', cabecas: 8, quilos: 296, area: 2.55, esperado: -4.794469 },
    {
      caso: 'CD-14 · Pasto 35: 87 cab de 400 kg em 15,972 ha',
      cabecas: 87,
      quilos: 400,
      area: 15.972,
      esperado: -72.142326,
    },
  ])('$caso na seca têm saldo de $esperado cab', ({ cabecas, quilos, area, esperado }) => {
    const pesoMedio = pesoMedioDeTeste(quilos, 'pesagem');
    const areaEfetiva = hectaresDeTeste(area);
    const carga = cargaDoPasto({ cabecas: cabecasDeTeste(cabecas), pesoMedio, areaEfetiva });

    const saldo = saldoEmCabecas({ suporte: SUPORTE_DO_PASTO_17.naSeca, carga, areaEfetiva, pesoMedio });

    expect(saldo.cabecas).toBeCloseTo(esperado, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('D-043 · saldo de carga estimada sai estimado', () => {
    const saldo = saldoEmCabecas({
      suporte: SUPORTE_DO_PASTO_01.naSeca,
      carga: { kgPvPorHa: kgPvPorHaDeTeste(6847.093669011477), origem: 'estimado' },
      areaEfetiva: AREA_EFETIVA_DO_PASTO_01,
      pesoMedio: PESO_DO_PASTO_01,
    });

    expect(saldo.origem).toBe('estimado');
  });
});
