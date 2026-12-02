import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { kgMsPorHaDeTeste } from '../testes/index.ts';
import {
  CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
  MANEJO_DA_FAZENDA_EXEMPLO,
  PARAMETROS_DO_PASTO_01,
  PARAMETROS_DO_PASTO_17,
  PRODUCAO_DO_ANO_INTEIRA,
} from '../testes/pastosDosCasosDourados.ts';
import { balancoDeForragemDoAno } from './balancoDeForragem.ts';
import { capacidadeDeSuporteDoPasto } from './capacidadeDeSuporte.ts';
import type { KgMsPorHa } from './kgMsPorHa.ts';
import type { ParametrosDoPasto } from './parametrosDoPasto.ts';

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
    { caso: 'CD-03 · Pasto 01', parametros: PARAMETROS_DO_PASTO_01, consumida: 5500, emKg: 3500, emCm: 38.888889 },
    { caso: 'CD-04 · Pasto 17', parametros: PARAMETROS_DO_PASTO_17, consumida: 4750, emKg: 2750, emCm: 30.555556 },
  ])('$caso: consome $consumida kg MS/ha e deixa $emKg kg MS/ha ($emCm cm) no fim da seca', (caso) => {
    const balanco = balancoDoPasto(caso.parametros, COBERTURA_MORTA_DESEJADA);

    expect(balanco.forragemConsumida).toBeCloseTo(caso.consumida, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(balanco.residuoFinalDaSeca.kgMsPorHa).toBeCloseTo(caso.emKg, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(balanco.residuoFinalDaSeca.alturaEmCm).toBeCloseTo(caso.emCm, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('resíduo abaixo da cobertura morta desejada sai negativo, mostrando a falta de palhada sem escondê-la', () => {
    const balanco = balancoDoPasto(PARAMETROS_DO_PASTO_01, kgMsPorHaDeTeste(6000));

    expect(balanco.residuoFinalDaSeca.kgMsPorHa).toBeCloseTo(-500, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(balanco.residuoFinalDaSeca.alturaEmCm).toBeCloseTo(-500 / 90, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });
});
