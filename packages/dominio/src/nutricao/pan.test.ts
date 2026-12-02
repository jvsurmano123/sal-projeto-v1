import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import type { CategoriaAnimal } from '../rebanho/categoriaAnimal.ts';
import {
  cabecasDeTeste,
  fracaoDeTeste,
  gramasPorCabecaDiaDeTeste,
  mesDoAnoDeTeste,
  pesoDoSacoDeTeste,
  quilosDeTeste,
  reaisPorKgDeTeste,
} from '../testes/index.ts';
import { custoDoSuplementoPorKg, SEM_PRECO } from './custoDoSuplemento.ts';
import { diasDoMes } from './diasDoMes.ts';
import {
  calcularPan,
  celulasSemPlano,
  compararComVersaoAnterior,
  custoPorCabecaDia,
  quilosDaCelula,
  rascunhoComRebanhoAtual,
  SEM_CABECAS,
  validarPublicacaoDoPan,
  VERSAO_REGRA_DO_PAN,
  type CalculoDoPan,
  type CelulaDoPan,
  type CelulaPlanejada,
  type SuplementoDaVersao,
  type VersaoDoPan,
} from './pan.ts';
import { SEM_PESO_DO_SACO, sacosParaQuilos } from './sacos.ts';

const ANO_DO_EXEMPLO = 2027;
const MINERAL_M = 'mineral-m';
const PROTEINADO_P = 'proteinado-p';
const JANEIRO = 1;
const FEVEREIRO = 2;
const MARCO = 3;
const ABRIL = 4;
const JULHO = 7;
const MESES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

const SEM_SUPLEMENTACAO: CelulaDoPan = { tipo: 'sem_suplementacao' };
const VAZIA: CelulaDoPan = { tipo: 'vazia' };

const MINERAL_M_DA_VERSAO: SuplementoDaVersao = {
  suplemento: MINERAL_M,
  pesoDoSaco: pesoDoSacoDeTeste(25),
  custoPorKg: reaisPorKgDeTeste(2.8),
};

const PROTEINADO_P_DA_VERSAO: SuplementoDaVersao = {
  suplemento: PROTEINADO_P,
  pesoDoSaco: pesoDoSacoDeTeste(30),
  custoPorKg: reaisPorKgDeTeste(2.9),
};

function com(suplemento: string, gramas: number): CelulaDoPan {
  return { tipo: 'suplemento', suplemento, consumo: gramasPorCabecaDiaDeTeste(gramas) };
}

function linha(
  categoria: CategoriaAnimal,
  cabecas: number,
  celulaDoMes: (mes: number) => CelulaDoPan,
): ReadonlyArray<CelulaPlanejada> {
  return MESES.map((mes) => ({
    categoria,
    mes: mesDoAnoDeTeste(mes),
    cabecas: cabecasDeTeste(cabecas),
    celula: celulaDoMes(mes),
  }));
}

function nosMeses(meses: ReadonlyArray<number>, celula: CelulaDoPan): (mes: number) => CelulaDoPan {
  return (mes) => (meses.includes(mes) ? celula : SEM_SUPLEMENTACAO);
}

function versao(
  celulas: ReadonlyArray<CelulaPlanejada>,
  suplementos: ReadonlyArray<SuplementoDaVersao> = [MINERAL_M_DA_VERSAO, PROTEINADO_P_DA_VERSAO],
): VersaoDoPan {
  return { ano: ANO_DO_EXEMPLO, celulas, suplementos };
}

function versaoDoExemplo(gramasDoGarroteNoMineral = 100): VersaoDoPan {
  return versao([
    ...linha('garrote', 250, (mes) => {
      if (mes === JANEIRO || mes === FEVEREIRO) {
        return com(MINERAL_M, gramasDoGarroteNoMineral);
      }
      return mes === JULHO ? com(PROTEINADO_P, 1000) : SEM_SUPLEMENTACAO;
    }),
    ...linha('vaca_com_cria', 180, nosMeses([JANEIRO, FEVEREIRO, JULHO], com(MINERAL_M, 80))),
    ...linha('bezerro_mamando', 150, () => SEM_SUPLEMENTACAO),
  ]);
}

function versaoDeJaneiroEFevereiro(suplementos?: ReadonlyArray<SuplementoDaVersao>): VersaoDoPan {
  return versao(
    [
      ...linha('garrote', 250, nosMeses([JANEIRO, FEVEREIRO], com(MINERAL_M, 100))),
      ...linha('vaca_com_cria', 180, nosMeses([JANEIRO, FEVEREIRO], com(MINERAL_M, 80))),
      ...linha('bezerro_mamando', 150, () => SEM_SUPLEMENTACAO),
    ],
    suplementos,
  );
}

function calculo(informada: VersaoDoPan): CalculoDoPan {
  const resultado = calcularPan(informada);
  if (!resultado.ok) {
    throw new ErroInterno(`cálculo do PAN falhou: ${resultado.erro.codigo}`);
  }
  return resultado.valor;
}

function doMes(calculado: CalculoDoPan, suplemento: string, mes: number) {
  return calculado.meses.find((linhaDoMes) => linhaDoMes.suplemento === suplemento && linhaDoMes.mes === mes);
}

function doAno(calculado: CalculoDoPan, suplemento: string) {
  return calculado.totaisDoAno.find((total) => total.suplemento === suplemento);
}

describe('ENG-027 · versão da regra do PAN', () => {
  it('exporta a versão 1 e a registra no cálculo', () => {
    expect(VERSAO_REGRA_DO_PAN).toBe(1);
    expect(calculo(versaoDoExemplo()).versaoDaRegra).toBe(VERSAO_REGRA_DO_PAN);
  });
});

describe('D-083 · spec 0006 (R-02, P-06) · kg da categoria no mês = cabeças × g/cab/dia × dias ÷ 1000', () => {
  it('PAN-01: 250 cab × 100 g × 31 dias = 775,0 kg', () => {
    const quilos = quilosDaCelula(
      cabecasDeTeste(250),
      gramasPorCabecaDiaDeTeste(100),
      diasDoMes(ANO_DO_EXEMPLO, mesDoAnoDeTeste(JANEIRO)),
    );

    expect(quilos).toBe(775);
  });

  it('PAN-03: fevereiro de 2028 (bissexto) tem 29 dias: 250 × 100 g = 725,0 kg', () => {
    expect(
      quilosDaCelula(cabecasDeTeste(250), gramasPorCabecaDiaDeTeste(100), diasDoMes(2028, mesDoAnoDeTeste(FEVEREIRO))),
    ).toBe(725);
  });

  it('0 cabeças dão 0 kg', () => {
    expect(
      quilosDaCelula(cabecasDeTeste(0), gramasPorCabecaDiaDeTeste(100), diasDoMes(ANO_DO_EXEMPLO, mesDoAnoDeTeste(1))),
    ).toBe(0);
  });
});

describe('D-901 · D-905 · spec 0006 (R-04, P-07) · sacos = kg ÷ peso do saco, arredondado para cima', () => {
  it('PAN-05: 1.000,0 kg em saco de 25 kg = 40 sacos exatos, sem um saco a mais', () => {
    expect(sacosParaQuilos(quilosDeTeste(1000), pesoDoSacoDeTeste(25))).toBe(40);
  });

  it('1.221,4 kg em saco de 25 kg = 49 sacos (48,856 sobe)', () => {
    expect(sacosParaQuilos(quilosDeTeste(1221.4), pesoDoSacoDeTeste(25))).toBe(49);
  });

  it('0 kg = 0 sacos', () => {
    expect(sacosParaQuilos(quilosDeTeste(0), pesoDoSacoDeTeste(25))).toBe(0);
  });

  it('PAN-06: sem peso do saco, devolve "sem peso do saco" e nunca conta com 30 kg', () => {
    expect(sacosParaQuilos(quilosDeTeste(1221.4), SEM_PESO_DO_SACO)).toEqual(SEM_PESO_DO_SACO);
  });
});

describe('D-092 · spec 0006 (R-06) · custo por cabeça por dia = g/cab/dia ÷ 1000 × R$/kg', () => {
  it.each([
    { caso: 'garrote no Mineral M', gramas: 100, reaisPorKg: 2.8, esperado: 0.28 },
    { caso: 'garrote no Proteinado P', gramas: 1000, reaisPorKg: 2.9, esperado: 2.9 },
    { caso: 'vaca com cria no Mineral M', gramas: 80, reaisPorKg: 2.8, esperado: 0.224 },
  ])('$caso: $gramas g × R$ $reaisPorKg/kg = R$ $esperado', ({ gramas, reaisPorKg, esperado }) => {
    const custo = custoPorCabecaDia(gramasPorCabecaDiaDeTeste(gramas), reaisPorKgDeTeste(reaisPorKg));

    expect(custo).toBeCloseTo(esperado, 9);
  });

  it('P-05: suplemento sem preço deixa o custo por cabeça "sem preço"', () => {
    expect(custoPorCabecaDia(gramasPorCabecaDiaDeTeste(100), SEM_PRECO)).toEqual(SEM_PRECO);
  });
});

describe('D-080 · D-083 · D-901 · spec 0006 (R-03, R-04, R-06) · kg, sacos e custo por suplemento × mês', () => {
  it('PAN-02: Mineral M em janeiro = 1.221,4 kg, 49 sacos de 25 kg e R$ 3.419,92', () => {
    const janeiro = doMes(calculo(versaoDoExemplo()), MINERAL_M, JANEIRO);

    expect(janeiro?.quilos).toBeCloseTo(1221.4, 9);
    expect(janeiro?.sacos).toBe(49);
    expect(janeiro?.custo).toBe(3419.92);
  });

  it('exemplo da spec: fevereiro (28 dias) com Mineral M = 1.103,2 kg, 45 sacos e R$ 3.088,96', () => {
    const fevereiro = doMes(calculo(versaoDoExemplo()), MINERAL_M, FEVEREIRO);

    expect(fevereiro).toEqual({ suplemento: MINERAL_M, mes: FEVEREIRO, quilos: 1103.2, sacos: 45, custo: 3088.96 });
  });

  it('exemplo da spec: julho com Proteinado P = 7.750,0 kg, 259 sacos de 30 kg e R$ 22.475,00; Mineral M = 446,4 kg, 18 sacos e R$ 1.249,92', () => {
    const calculado = calculo(versaoDoExemplo());

    expect(doMes(calculado, PROTEINADO_P, JULHO)).toEqual({
      suplemento: PROTEINADO_P,
      mes: JULHO,
      quilos: 7750,
      sacos: 259,
      custo: 22475,
    });
    expect(doMes(calculado, MINERAL_M, JULHO)).toEqual({
      suplemento: MINERAL_M,
      mes: JULHO,
      quilos: 446.4,
      sacos: 18,
      custo: 1249.92,
    });
  });

  it('lista os meses em ordem e, dentro do mês, os suplementos na ordem da versão; mês sem consumo não aparece', () => {
    const ordem = calculo(versaoDoExemplo()).meses.map(({ mes, suplemento }) => `${String(mes)}:${suplemento}`);

    expect(ordem).toEqual(['1:mineral-m', '2:mineral-m', '7:mineral-m', '7:proteinado-p']);
  });

  it('PAN-04 · P-03: 255 kg + 255 kg do mesmo suplemento no mês = 21 sacos de 25 kg, não 11 + 11 = 22', () => {
    const calculado = calculo(
      versao([
        ...linha('garrote', 85, nosMeses([ABRIL], com(MINERAL_M, 100))),
        ...linha('novilha', 85, nosMeses([ABRIL], com(MINERAL_M, 100))),
      ]),
    );

    expect(doMes(calculado, MINERAL_M, ABRIL)).toEqual({
      suplemento: MINERAL_M,
      mes: ABRIL,
      quilos: 510,
      sacos: 21,
      custo: 1428,
    });
  });

  it('PAN-06 · P-07: suplemento sem peso do saco mostra os kg e "sem peso do saco" nos sacos, no mês e no ano', () => {
    const calculado = calculo(
      versaoDeJaneiroEFevereiro([{ ...MINERAL_M_DA_VERSAO, pesoDoSaco: SEM_PESO_DO_SACO }, PROTEINADO_P_DA_VERSAO]),
    );

    expect(doMes(calculado, MINERAL_M, JANEIRO)?.quilos).toBeCloseTo(1221.4, 9);
    expect(doMes(calculado, MINERAL_M, JANEIRO)?.sacos).toEqual(SEM_PESO_DO_SACO);
    expect(doAno(calculado, MINERAL_M)?.sacos).toEqual(SEM_PESO_DO_SACO);
  });

  it('PAN-08 · P-05: suplemento sem preço mostra "sem preço" no custo; kg e sacos continuam', () => {
    const calculado = calculo(
      versaoDeJaneiroEFevereiro([{ ...MINERAL_M_DA_VERSAO, custoPorKg: SEM_PRECO }, PROTEINADO_P_DA_VERSAO]),
    );

    expect(doMes(calculado, MINERAL_M, JANEIRO)).toEqual({
      suplemento: MINERAL_M,
      mes: JANEIRO,
      quilos: 1221.4,
      sacos: 49,
      custo: SEM_PRECO,
    });
    expect(doAno(calculado, MINERAL_M)?.custo).toEqual(SEM_PRECO);
    expect(calculado.custoDoAno).toEqual(SEM_PRECO);
    expect(calculado.custoPorCabecaNoAno).toEqual(SEM_PRECO);
  });
});

describe('spec 0006 (R-07, P-03) · totais do ano por suplemento', () => {
  it('PAN-15: Mineral M com janeiro e fevereiro do exemplo = 2.324,6 kg, 94 sacos (49 + 45) e R$ 6.508,88', () => {
    const calculado = calculo(versaoDeJaneiroEFevereiro());

    expect(calculado.totaisDoAno).toEqual([{ suplemento: MINERAL_M, quilos: 2324.6, sacos: 94, custo: 6508.88 }]);
    expect(calculado.custoDoAno).toBe(6508.88);
  });

  it('D-922: custo por cabeça no ano = custo do ano ÷ média mensal de cabeças (R$ 6.508,88 ÷ 580 = R$ 11,22)', () => {
    expect(calculo(versaoDeJaneiroEFevereiro()).custoPorCabecaNoAno).toBe(11.22);
  });

  it('exemplo completo: Mineral M = 2.771,0 kg, 112 sacos e R$ 7.758,80; Proteinado P = 7.750,0 kg, 259 sacos e R$ 22.475,00', () => {
    const calculado = calculo(versaoDoExemplo());

    expect(calculado.totaisDoAno).toEqual([
      { suplemento: MINERAL_M, quilos: 2771, sacos: 112, custo: 7758.8 },
      { suplemento: PROTEINADO_P, quilos: 7750, sacos: 259, custo: 22475 },
    ]);
    expect(calculado.custoDoAno).toBe(30233.8);
  });

  it('PAN sem nenhuma cabeça não tem custo por cabeça: "sem cabeças"', () => {
    const calculado = calculo(versao(linha('garrote', 0, () => com(MINERAL_M, 100))));

    expect(calculado.totaisDoAno).toEqual([]);
    expect(calculado.custoDoAno).toBe(0);
    expect(calculado.custoPorCabecaNoAno).toEqual(SEM_CABECAS);
  });
});

describe('D-722 · spec 0006 (R-08) · a versão guarda o R$/kg usado', () => {
  it('PAN-13: o custo do insumo muda depois da publicação e a versão continua com R$ 2,80/kg', () => {
    const custoNaPublicacao = custoDoSuplementoPorKg([
      { inclusao: fracaoDeTeste(0.6), custo: reaisPorKgDeTeste(4) },
      { inclusao: fracaoDeTeste(0.4), custo: reaisPorKgDeTeste(1) },
    ]);
    if (!custoNaPublicacao.ok) {
      throw new ErroInterno('fórmula do exemplo inválida');
    }
    const publicada = versaoDeJaneiroEFevereiro([
      { ...MINERAL_M_DA_VERSAO, custoPorKg: custoNaPublicacao.valor },
      PROTEINADO_P_DA_VERSAO,
    ]);

    const custoDepois = custoDoSuplementoPorKg([
      { inclusao: fracaoDeTeste(0.6), custo: reaisPorKgDeTeste(5) },
      { inclusao: fracaoDeTeste(0.4), custo: reaisPorKgDeTeste(1) },
    ]);

    expect(custoDepois.ok && custoDepois.valor).toBeCloseTo(3.4, 9);
    expect(doMes(calculo(publicada), MINERAL_M, JANEIRO)?.custo).toBe(3419.92);
  });
});

describe('D-301 · D-921 · spec 0006 (R-09) · pode publicar?', () => {
  it('PAN-09: "sem suplementação" é aceito como célula preenchida', () => {
    expect(validarPublicacaoDoPan(versaoDoExemplo()).ok).toBe(true);
  });

  it('PAN-10: Garrote com 250 cab em março e célula vazia não publica e aponta Garrote · mar', () => {
    const resultado = validarPublicacaoDoPan(
      versao(linha('garrote', 250, (mes) => (mes === MARCO ? VAZIA : com(MINERAL_M, 100)))),
    );

    expect(resultado).toEqual({
      ok: false,
      erro: { codigo: 'celulas_vazias_com_cabecas', celulas: [{ categoria: 'garrote', mes: MARCO }] },
    });
  });

  it('PAN-11: Bezerro com 0 cab em março e célula vazia publica ("— 0 cab")', () => {
    const resultado = validarPublicacaoDoPan(
      versao([
        ...linha('garrote', 250, () => com(MINERAL_M, 100)),
        ...MESES.map((mes) => ({
          categoria: 'bezerro_mamando' as const,
          mes: mesDoAnoDeTeste(mes),
          cabecas: cabecasDeTeste(mes === MARCO ? 0 : 150),
          celula: mes === MARCO ? VAZIA : SEM_SUPLEMENTACAO,
        })),
      ]),
    );

    expect(resultado.ok).toBe(true);
  });

  it('D-921: publica com "sem preço" e "sem peso do saco" e devolve o resumo com os avisos no lugar do número', () => {
    const resultado = validarPublicacaoDoPan(
      versaoDeJaneiroEFevereiro([
        { suplemento: MINERAL_M, pesoDoSaco: SEM_PESO_DO_SACO, custoPorKg: SEM_PRECO },
        PROTEINADO_P_DA_VERSAO,
      ]),
    );

    expect(resultado.ok && resultado.valor.totaisDoAno).toEqual([
      { suplemento: MINERAL_M, quilos: 2324.6, sacos: SEM_PESO_DO_SACO, custo: SEM_PRECO },
    ]);
  });

  it('não publica quando o cálculo falha', () => {
    const resultado = validarPublicacaoDoPan(versaoDeJaneiroEFevereiro([PROTEINADO_P_DA_VERSAO]));

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'suplemento_sem_dados', suplemento: MINERAL_M } });
  });
});

describe('D-301 · spec 0006 (R-09) · células sem plano que impedem publicar', () => {
  it('lista Garrote · mar quando a célula está vazia com cabeças, antes de tentar publicar', () => {
    const semPlano = celulasSemPlano(
      versao(linha('garrote', 250, (mes) => (mes === MARCO ? VAZIA : com(MINERAL_M, 100)))),
    );

    expect(semPlano).toEqual([{ categoria: 'garrote', mes: MARCO }]);
  });

  it('não lista célula vazia com 0 cabeças nem "sem suplementação"', () => {
    const semPlano = celulasSemPlano(
      versao(
        MESES.map((mes) => ({
          categoria: 'bezerro_mamando' as const,
          mes: mesDoAnoDeTeste(mes),
          cabecas: cabecasDeTeste(mes === MARCO ? 0 : 150),
          celula: mes === MARCO ? VAZIA : SEM_SUPLEMENTACAO,
        })),
      ),
    );

    expect(semPlano).toEqual([]);
  });
});

describe('D-920 · spec 0006 (P-01) · rascunho com o rebanho de hoje igual nos 12 meses', () => {
  it('cria as 12 células de cada categoria com as cabeças de hoje e sem suplemento escolhido', () => {
    const celulas = rascunhoComRebanhoAtual([
      { categoria: 'garrote', cabecas: cabecasDeTeste(250) },
      { categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(180) },
    ]);

    expect(celulas).toHaveLength(24);
    expect(celulas.filter((celula) => celula.categoria === 'garrote').map(({ mes }) => mes)).toEqual([...MESES]);
    expect(celulas.every((celula) => celula.celula.tipo === 'vazia')).toBe(true);
    expect(celulas.find((celula) => celula.categoria === 'vaca_com_cria' && celula.mes === 12)?.cabecas).toBe(180);
  });

  it('o consultor edita o mês que quiser: o rascunho intocado não publica', () => {
    const resultado = validarPublicacaoDoPan(
      versao(rascunhoComRebanhoAtual([{ categoria: 'garrote', cabecas: cabecasDeTeste(250) }])),
    );

    expect(
      !resultado.ok && resultado.erro.codigo === 'celulas_vazias_com_cabecas' && resultado.erro.celulas,
    ).toHaveLength(12);
  });
});

describe('D-302 · spec 0006 (R-11) · resumo com a diferença para a versão anterior', () => {
  it('PAN-12: garrote de 100 g para 120 g em jan e fev = Mineral M +295,0 kg (jan +155,0; fev +140,0) e +R$ 826,00', () => {
    const diferenca = compararComVersaoAnterior(calculo(versaoDoExemplo(120)), calculo(versaoDoExemplo(100)));

    expect(diferenca).toEqual([
      {
        suplemento: MINERAL_M,
        quilos: 295,
        custo: 826,
        meses: [
          { mes: JANEIRO, quilos: 155 },
          { mes: FEVEREIRO, quilos: 140 },
        ],
      },
      { suplemento: PROTEINADO_P, quilos: 0, custo: 0, meses: [] },
    ]);
  });

  it('suplemento que saiu da versão nova aparece com a diferença negativa', () => {
    const diferenca = compararComVersaoAnterior(calculo(versaoDeJaneiroEFevereiro()), calculo(versaoDoExemplo()));

    expect(diferenca).toEqual([
      { suplemento: MINERAL_M, quilos: -446.4, custo: -1249.92, meses: [{ mes: JULHO, quilos: -446.4 }] },
      { suplemento: PROTEINADO_P, quilos: -7750, custo: -22475, meses: [{ mes: JULHO, quilos: -7750 }] },
    ]);
  });

  it('P-05: se uma das versões está sem preço, a diferença de custo é "sem preço"', () => {
    const semPreco = versaoDeJaneiroEFevereiro([
      { ...MINERAL_M_DA_VERSAO, custoPorKg: SEM_PRECO },
      PROTEINADO_P_DA_VERSAO,
    ]);

    const diferenca = compararComVersaoAnterior(calculo(semPreco), calculo(versaoDeJaneiroEFevereiro()));

    expect(diferenca).toEqual([{ suplemento: MINERAL_M, quilos: 0, custo: SEM_PRECO, meses: [] }]);
  });
});

describe('spec 0006 · versão do PAN inconsistente', () => {
  it('recusa suplemento usado numa célula sem peso do saco e custo informados na versão', () => {
    expect(calcularPan(versaoDeJaneiroEFevereiro([PROTEINADO_P_DA_VERSAO]))).toEqual({
      ok: false,
      erro: { codigo: 'suplemento_sem_dados', suplemento: MINERAL_M },
    });
  });

  it('recusa a mesma categoria duas vezes no mesmo mês', () => {
    const repetida = linha('garrote', 250, () => SEM_SUPLEMENTACAO);

    expect(calcularPan(versao([...repetida, ...repetida.slice(0, 1)]))).toEqual({
      ok: false,
      erro: { codigo: 'celula_repetida', categoria: 'garrote', mes: JANEIRO },
    });
  });

  it.each([0, 2027.5, Number.NaN])('recusa o ano %s', (ano) => {
    expect(calcularPan({ ...versaoDoExemplo(), ano })).toEqual({
      ok: false,
      erro: { codigo: 'ano_do_pan_invalido', informado: ano },
    });
  });
});
