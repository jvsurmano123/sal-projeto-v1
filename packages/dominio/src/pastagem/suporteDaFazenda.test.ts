import { describe, expect, it } from 'vitest';
import { hectaresDeTeste, suporteNasEpocasDeTeste } from '../testes/index.ts';
import {
  CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
  PASTOS_DA_FAZENDA_EXEMPLO,
  SUPORTE_DO_PASTO_01,
} from '../testes/pastosDosCasosDourados.ts';
import { suporteNaEpoca } from './capacidadeDeSuporte.ts';
import { capacidadeDeSuporteDaFazenda } from './suporteDaFazenda.ts';

function suporte(nasAguas: number, naSeca: number, mediaDoAno: number) {
  return suporteNasEpocasDeTeste({ nasAguas, naSeca, mediaDoAno });
}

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
