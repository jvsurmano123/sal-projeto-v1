import { describe, expect, it } from 'vitest';
import { fracaoDeTeste, kgMsPorHaDeTeste, kgPvPorHaDeTeste, parametrosDoPastoDeTeste } from '../testes/index.ts';
import {
  CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
  PADRAO_DO_BRAQUIARAO,
  PARAMETROS_DO_PASTO_01,
  PARAMETROS_DO_PASTO_17,
  PRODUCAO_DO_ANO_INTEIRA,
} from '../testes/pastosDosCasosDourados.ts';
import {
  capacidadeDeSuporteDoPasto,
  producaoEfetiva,
  suporteNaEpoca,
  VERSAO_REGRA_DA_CAPACIDADE_DE_SUPORTE,
  type SuporteNasEpocas,
} from './capacidadeDeSuporte.ts';

const JUSTIFICATIVA = 'Medição de campo diferente da tabela';

function esperarSuporte(resultado: ReturnType<typeof capacidadeDeSuporteDoPasto>, esperado: SuporteNasEpocas) {
  expect(resultado.ok).toBe(true);
  const suporte = resultado.ok ? resultado.valor : undefined;
  expect(suporte?.nasAguas).toBeCloseTo(esperado.nasAguas, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  expect(suporte?.naSeca).toBeCloseTo(esperado.naSeca, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  expect(suporte?.mediaDoAno).toBeCloseTo(esperado.mediaDoAno, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
}

function suporteEsperado(nasAguas: number, naSeca: number, mediaDoAno: number): SuporteNasEpocas {
  return {
    nasAguas: kgPvPorHaDeTeste(nasAguas),
    naSeca: kgPvPorHaDeTeste(naSeca),
    mediaDoAno: kgPvPorHaDeTeste(mediaDoAno),
  };
}

describe('D-097 · spec 0005 (3.2) · producaoEfetiva = produção potencial × fração do ano', () => {
  it('CD-05: 11.000 kg MS/ha × 100% = 11.000 kg MS/ha', () => {
    expect(producaoEfetiva(kgMsPorHaDeTeste(11000), fracaoDeTeste(1))).toBe(11000);
  });

  it('pasto regular entrega 80% do potencial: 11.000 × 80% = 8.800', () => {
    expect(producaoEfetiva(kgMsPorHaDeTeste(11000), fracaoDeTeste(0.8))).toBeCloseTo(8800, 9);
  });

  it('0% do potencial dá 0 kg MS/ha', () => {
    expect(producaoEfetiva(kgMsPorHaDeTeste(11000), fracaoDeTeste(0))).toBe(0);
  });
});

describe('D-911 · spec 0005 (3.2) · capacidadeDeSuporteDoPasto nas águas, na seca e na média do ano', () => {
  it('CD-03 · Pasto 01: 600 nas águas, 604,651 na seca e 602,740 kg PV/ha na média', () => {
    const resultado = capacidadeDeSuporteDoPasto({
      parametros: PARAMETROS_DO_PASTO_01,
      fracaoDeProducaoEfetiva: PRODUCAO_DO_ANO_INTEIRA,
    });

    esperarSuporte(resultado, suporteEsperado(600, 604.651163, 602.739726));
    expect(resultado.ok && resultado.valor.producaoEfetiva).toBe(11000);
  });

  it('CD-04 · Pasto 17 com ajuste local: 733,333 nas águas, 372,093 na seca e 520,548 na média', () => {
    const resultado = capacidadeDeSuporteDoPasto({
      parametros: PARAMETROS_DO_PASTO_17,
      fracaoDeProducaoEfetiva: PRODUCAO_DO_ANO_INTEIRA,
    });

    esperarSuporte(resultado, suporteEsperado(733.333333, 372.093023, 520.547945));
    expect(resultado.ok && resultado.valor.producaoEfetiva).toBe(9500);
  });

  it('D-913 · o ajuste do Pasto 17 muda só o Pasto 17: o Pasto 01 do mesmo padrão continua com o CD-03', () => {
    const pasto17 = capacidadeDeSuporteDoPasto({
      parametros: PARAMETROS_DO_PASTO_17,
      fracaoDeProducaoEfetiva: PRODUCAO_DO_ANO_INTEIRA,
    });
    const pasto01 = capacidadeDeSuporteDoPasto({
      parametros: parametrosDoPastoDeTeste(PADRAO_DO_BRAQUIARAO),
      fracaoDeProducaoEfetiva: PRODUCAO_DO_ANO_INTEIRA,
    });

    expect(pasto17.ok && pasto17.valor.nasAguas).toBeCloseTo(733.333333, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    esperarSuporte(pasto01, suporteEsperado(600, 604.651163, 602.739726));
  });

  it('D-916 · a OF da seca ajustada no pasto muda só o suporte da seca: 6.500 ÷ 215 ÷ 6,3%', () => {
    const parametros = parametrosDoPastoDeTeste(PADRAO_DO_BRAQUIARAO, {
      justificativa: JUSTIFICATIVA,
      valores: { ofertaDeForragemNaSeca: 0.063 },
    });

    const resultado = capacidadeDeSuporteDoPasto({ parametros, fracaoDeProducaoEfetiva: PRODUCAO_DO_ANO_INTEIRA });

    const naSeca = 6500 / 215 / 0.063;
    esperarSuporte(resultado, suporteEsperado(600, naSeca, (150 * 600 + 215 * naSeca) / 365));
  });

  it('a fração de produção efetiva reduz só a forragem das águas: 11.000 × 90% − 6.500 = 3.400 ÷ 150 ÷ 5%', () => {
    const resultado = capacidadeDeSuporteDoPasto({
      parametros: PARAMETROS_DO_PASTO_01,
      fracaoDeProducaoEfetiva: fracaoDeTeste(0.9),
    });

    const nasAguas = (9900 - 6500) / 150 / 0.05;
    esperarSuporte(resultado, suporteEsperado(nasAguas, 604.651163, (150 * nasAguas + 215 * 604.651163) / 365));
  });

  it('sem diferimento não há capim guardado: o suporte da seca é 0 e toda a produção vai para as águas', () => {
    const parametros = parametrosDoPastoDeTeste(PADRAO_DO_BRAQUIARAO, {
      justificativa: JUSTIFICATIVA,
      valores: { diferimento: 0 },
    });

    const resultado = capacidadeDeSuporteDoPasto({ parametros, fracaoDeProducaoEfetiva: PRODUCAO_DO_ANO_INTEIRA });

    const nasAguas = 11000 / 150 / 0.05;
    esperarSuporte(resultado, suporteEsperado(nasAguas, 0, (150 * nasAguas) / 365));
  });

  it('diferimento igual à produção efetiva: o suporte das águas é 0 e toda a produção vai para a seca', () => {
    const parametros = parametrosDoPastoDeTeste(PADRAO_DO_BRAQUIARAO, {
      justificativa: JUSTIFICATIVA,
      valores: { diferimento: 11000 },
    });

    const resultado = capacidadeDeSuporteDoPasto({ parametros, fracaoDeProducaoEfetiva: PRODUCAO_DO_ANO_INTEIRA });

    const naSeca = 11000 / 215 / 0.05;
    esperarSuporte(resultado, suporteEsperado(0, naSeca, (215 * naSeca) / 365));
  });

  it('diferimento maior que a produção efetiva é recusado: o suporte das águas ficaria negativo', () => {
    const resultado = capacidadeDeSuporteDoPasto({
      parametros: PARAMETROS_DO_PASTO_01,
      fracaoDeProducaoEfetiva: fracaoDeTeste(0.5),
    });

    expect(resultado).toEqual({
      ok: false,
      erro: { codigo: 'diferimento_acima_da_producao_efetiva', diferimento: 6500, producaoEfetiva: 5500 },
    });
  });

  it('ENG-027 · a capacidade de suporte está na versão 1 da regra, com as saídas dos casos CD-03 e CD-04', () => {
    expect(VERSAO_REGRA_DA_CAPACIDADE_DE_SUPORTE).toBe(1);
  });
});

describe('D-911 · suporteNaEpoca escolhe o suporte das águas ou da seca', () => {
  const suporte = suporteEsperado(600, 604.651163, 602.739726);

  it.each([
    ['aguas', 600],
    ['seca', 604.651163],
  ] as const)('na época %s devolve %s kg PV/ha', (epoca, esperado) => {
    expect(suporteNaEpoca(suporte, epoca)).toBe(esperado);
  });
});
