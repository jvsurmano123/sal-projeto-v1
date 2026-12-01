import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno';
import { kgMsPorHaDeTeste } from '../testes';
import {
  CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
  MANEJO_DA_FAZENDA_EXEMPLO,
  PARAMETROS_DO_PASTO_01,
  PARAMETROS_DO_PASTO_17,
  PRODUCAO_DO_ANO_INTEIRA,
} from '../testes/pastosDosCasosDourados';
import { balancoDeForragemDoAno } from './balancoDeForragem';
import { capacidadeDeSuporteDoPasto } from './capacidadeDeSuporte';
import type { KgMsPorHa } from './kgMsPorHa';
import type { ParametrosDoPasto } from './parametrosDoPasto';

const COBERTURA_MORTA_DESEJADA = kgMsPorHaDeTeste(2000);

function balancoDoPasto(parametros: ParametrosDoPasto, coberturaMorta: KgMsPorHa) {
  const suporte = capacidadeDeSuporteDoPasto({ parametros, fracaoDeProducaoEfetiva: PRODUCAO_DO_ANO_INTEIRA });
  if (!suporte.ok) {
    throw new ErroInterno('Caso dourado com suporte inválido');
  }
  return balancoDeForragemDoAno({
    parametros,
    suporte: suporte.valor,
    consumoDoPesoVivo: MANEJO_DA_FAZENDA_EXEMPLO.consumoDoPesoVivo,
    coberturaMorta,
  });
}

describe('D-911 · spec 0005 (3.2) · balancoDeForragemDoAno: forragem consumida e resíduo final da seca', () => {
  it.each([
    ['CD-03 · Pasto 01', PARAMETROS_DO_PASTO_01, 5500, 3500, 38.888889],
    ['CD-04 · Pasto 17', PARAMETROS_DO_PASTO_17, 4750, 2750, 30.555556],
  ])(
    '%s: consome %s kg MS/ha e deixa %s kg MS/ha (%s cm) no fim da seca',
    (_caso, parametros, consumida, residuoEmKg, residuoEmCm) => {
      const balanco = balancoDoPasto(parametros, COBERTURA_MORTA_DESEJADA);

      expect(balanco.forragemConsumida).toBeCloseTo(consumida, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
      expect(balanco.residuoFinalDaSeca.kgMsPorHa).toBeCloseTo(residuoEmKg, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
      expect(balanco.residuoFinalDaSeca.alturaEmCm).toBeCloseTo(residuoEmCm, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    },
  );

  it('resíduo abaixo da cobertura morta desejada sai negativo, mostrando a falta de palhada sem escondê-la', () => {
    const balanco = balancoDoPasto(PARAMETROS_DO_PASTO_01, kgMsPorHaDeTeste(6000));

    expect(balanco.residuoFinalDaSeca.kgMsPorHa).toBeCloseTo(-500, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(balanco.residuoFinalDaSeca.alturaEmCm).toBeCloseTo(-500 / 90, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });
});
