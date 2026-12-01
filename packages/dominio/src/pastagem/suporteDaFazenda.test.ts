import { describe, expect, it } from 'vitest';
import { hectaresDeTeste, kgPvPorHaDeTeste } from '../testes';
import { CASAS_DECIMAIS_DOS_CASOS_DOURADOS } from '../testes/pastosDosCasosDourados';
import { suporteNaEpoca, type SuporteNasEpocas } from './capacidadeDeSuporte';
import { capacidadeDeSuporteDaFazenda } from './suporteDaFazenda';

const AREAS_EFETIVAS_DOS_PASTOS_01_A_16 = [
  5.994000000000001, 6.327, 6.327, 6.327, 6.327, 6.327, 6.327, 6.327, 4.3035, 4.3035, 4.3035, 4.3035, 4.3035, 4.3035,
  4.3035, 4.3035,
];

const AREAS_EFETIVAS_DOS_PASTOS_17_A_36 = [
  11.616, 11.616, 15.488, 4.114, 5.445, 3.63, 5.808, 2.55, 7.865, 3.388, 9.438, 7.744, 8.712, 13.068,
  27.104000000000003, 27.104000000000003, 10.89, 12.584, 15.972, 34.848,
];

function suporte(nasAguas: number, naSeca: number, mediaDoAno: number): SuporteNasEpocas {
  return {
    nasAguas: kgPvPorHaDeTeste(nasAguas),
    naSeca: kgPvPorHaDeTeste(naSeca),
    mediaDoAno: kgPvPorHaDeTeste(mediaDoAno),
  };
}

const SUPORTE_DO_PASTO_01 = suporte(600, 604.6511627906976, 602.7397260273973);
const SUPORTE_DO_PASTO_17 = suporte(733.3333333333333, 372.09302325581393, 520.5479452054794);

const PASTOS_DA_FAZENDA_EXEMPLO = [
  ...AREAS_EFETIVAS_DOS_PASTOS_01_A_16.map((area) => ({
    areaEfetiva: hectaresDeTeste(area),
    suporte: SUPORTE_DO_PASTO_01,
  })),
  ...AREAS_EFETIVAS_DOS_PASTOS_17_A_36.map((area) => ({
    areaEfetiva: hectaresDeTeste(area),
    suporte: SUPORTE_DO_PASTO_17,
  })),
];

describe('D-911 · spec 0005 (3.2) · capacidadeDeSuporteDaFazenda: média dos pastos ponderada pela área efetiva', () => {
  it('CD-18 · 36 pastos: 698,44 nas águas, 432,95 na seca e 542,06 kg PV/ha na média do ano', () => {
    const resultado = capacidadeDeSuporteDaFazenda(PASTOS_DA_FAZENDA_EXEMPLO);

    expect(resultado.ok).toBe(true);
    const fazenda = resultado.ok ? resultado.valor : SUPORTE_DO_PASTO_01;
    expect(fazenda.nasAguas).toBeCloseTo(698.439992, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.naSeca).toBeCloseTo(432.953502, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.mediaDoAno).toBeCloseTo(542.057539, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it.each([
    ['aguas', 698.439992],
    ['seca', 432.953502],
  ] as const)('CD-18 · suporteNaEpoca da fazenda na época %s dá %s kg PV/ha', (epoca, esperado) => {
    const resultado = capacidadeDeSuporteDaFazenda(PASTOS_DA_FAZENDA_EXEMPLO);

    expect(resultado.ok && suporteNaEpoca(resultado.valor, epoca)).toBeCloseTo(
      esperado,
      CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
    );
  });

  it('o pasto de área efetiva maior pesa mais: 1 ha com 600 e 3 ha com 200 dão 300 kg PV/ha', () => {
    const resultado = capacidadeDeSuporteDaFazenda([
      { areaEfetiva: hectaresDeTeste(1), suporte: suporte(600, 600, 600) },
      { areaEfetiva: hectaresDeTeste(3), suporte: suporte(200, 200, 200) },
    ]);

    expect(resultado).toEqual({ ok: true, valor: suporte(300, 300, 300) });
  });

  it('ENG-031 · fazenda sem pasto não tem média: devolve o erro em vez de um número inventado', () => {
    expect(capacidadeDeSuporteDaFazenda([])).toEqual({ ok: false, erro: { codigo: 'fazenda_sem_pasto' } });
  });
});
