import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import type { OrigemDoPeso } from '../rebanho/pesoMedio.ts';
import {
  cabecasDeTeste,
  diaDeTeste,
  fracaoDeTeste,
  hectaresDeTeste,
  pesoMedioDeTeste,
  suporteNasEpocasDeTeste,
  vedacaoDeTeste,
} from '../testes/index.ts';
import {
  CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
  FAIXAS_DE_LOTACAO_DA_PLANILHA,
  PASTOS_DA_FAZENDA_EXEMPLO,
  SUPORTE_DO_PASTO_01,
  SUPORTE_DO_PASTO_17,
} from '../testes/pastosDosCasosDourados.ts';
import {
  cargaSuporteDaFazenda,
  lotacaoDoPasto,
  percentualDePastosDentroDoSuporte,
  VERSAO_REGRA_DA_LOTACAO,
  type LotacaoDoPasto,
  type PastoNaLotacao,
  type ReferenciaDaLotacao,
} from './lotacao.ts';

const NA_SECA: ReferenciaDaLotacao = {
  epoca: 'seca',
  dia: diaDeTeste('2026-08-15'),
  faixas: FAIXAS_DE_LOTACAO_DA_PLANILHA,
};

const NAS_AGUAS: ReferenciaDaLotacao = { ...NA_SECA, epoca: 'aguas', dia: diaDeTeste('2027-01-20') };

const VEDADO_NA_SECA = vedacaoDeTeste('2026-07-01', '2026-10-31');

function gado(cabecas: number, quilos: number, origem: OrigemDoPeso = 'pesagem') {
  return { cabecas: cabecasDeTeste(cabecas), pesoMedio: pesoMedioDeTeste(quilos, origem) };
}

const PASTO_35: PastoNaLotacao = {
  areaEfetiva: hectaresDeTeste(15.972),
  suporte: SUPORTE_DO_PASTO_17,
  gado: [gado(87, 400)],
  vedacoes: [],
};

const GADO_DOS_7_LOTES_DO_CD_07: ReadonlyMap<number, ReadonlyArray<ReturnType<typeof gado>>> = new Map([
  [0, [gado(126, 325.7260273972603), gado(20, 325.7260273972603)]],
  [10, [gado(111, 273.587786259542), gado(20, 273.587786259542)]],
  [23, [gado(8, 296)]],
  [24, [gado(75, 330)]],
  [34, [gado(87, 400)]],
]);

const PASTOS_DO_CD_16: ReadonlyArray<PastoNaLotacao> = PASTOS_DA_FAZENDA_EXEMPLO.map((pasto, indice) => ({
  ...pasto,
  gado: GADO_DOS_7_LOTES_DO_CD_07.get(indice) ?? [],
  vedacoes: [],
}));

const INDICE_DO_PASTO_35 = 34;
const INDICE_DO_PASTO_36 = 35;

function comVedacaoNoPasto(indiceVedado: number): ReadonlyArray<PastoNaLotacao> {
  return PASTOS_DO_CD_16.map((pasto, indice) =>
    indice === indiceVedado ? { ...pasto, vedacoes: [VEDADO_NA_SECA] } : pasto,
  );
}

function sucessoDe<T, E>(resultado: Resultado<T, E>): T {
  if (!resultado.ok) {
    throw new ErroInterno('O teste esperava sucesso');
  }
  return resultado.valor;
}

function ocupado(lotacao: LotacaoDoPasto) {
  if (lotacao.situacao !== 'ocupado') {
    throw new ErroInterno(`O teste esperava pasto ocupado e recebeu ${lotacao.situacao}`);
  }
  return lotacao;
}

function valorDaFazenda(pastos: ReadonlyArray<PastoNaLotacao>, referencia: ReferenciaDaLotacao = NA_SECA) {
  return sucessoDe(cargaSuporteDaFazenda(pastos, referencia));
}

describe('ENG-027 · VERSAO_REGRA_DA_LOTACAO', () => {
  it('começa na versão 1', () => {
    expect(VERSAO_REGRA_DA_LOTACAO).toBe(1);
  });
});

describe('D-914 · D-912 · lotacaoDoPasto: cada pasto calculado sozinho, com o peso do próprio gado', () => {
  it('CD-14 · Pasto 35 na seca: carga 2.178,81, suporte 14,858 cab, saldo −72,14 cab e vermelho', () => {
    const lotacao = ocupado(lotacaoDoPasto(PASTO_35, NA_SECA));

    expect(lotacao.cabecas).toBe(87);
    expect(lotacao.suporte).toBeCloseTo(372.093023, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(lotacao.carga.kgPvPorHa).toBeCloseTo(2178.812923, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(lotacao.suporteEmCabecas.cabecas).toBeCloseTo(14.857674, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(lotacao.saldoEmCabecas.cabecas).toBeCloseTo(-72.142326, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(lotacao.relacao.situacao === 'calculada' && lotacao.relacao.valor).toBeCloseTo(
      5.85556,
      CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
    );
    expect(lotacao.classificacao).toEqual({ faixa: 'vermelho', situacao: 'acima_do_suporte' });
  });

  it('CD-06 · dois lotes no mesmo pasto somam: 126 de 306 kg + 20 de 450 kg = 47.556 kg ÷ 5,994 ha', () => {
    const lotacao = ocupado(
      lotacaoDoPasto(
        {
          areaEfetiva: hectaresDeTeste(5.994000000000001),
          suporte: SUPORTE_DO_PASTO_01,
          gado: [gado(126, 306), gado(20, 450)],
          vedacoes: [],
        },
        NA_SECA,
      ),
    );

    expect(lotacao.cabecas).toBe(146);
    expect(lotacao.pesoMedio.quilos).toBeCloseTo(325.726027, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(lotacao.carga.kgPvPorHa).toBeCloseTo(47556 / 5.994, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('D-911 · CD-28 · nas águas usa o suporte das águas: 600 × 5,994 ÷ 325,726 = 11,041 cab', () => {
    const lotacao = ocupado(
      lotacaoDoPasto(
        {
          areaEfetiva: hectaresDeTeste(5.994000000000001),
          suporte: SUPORTE_DO_PASTO_01,
          gado: [gado(146, 325.7260273972603)],
          vedacoes: [],
        },
        NAS_AGUAS,
      ),
    );

    expect(lotacao.suporte).toBe(600);
    expect(lotacao.suporteEmCabecas.cabecas).toBeCloseTo(11.041181, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('D-043 · gado com peso estimado deixa carga, suporte e saldo do pasto "≈ estimado"', () => {
    const lotacao = ocupado(lotacaoDoPasto({ ...PASTO_35, gado: [gado(80, 400), gado(7, 400, 'estimado')] }, NA_SECA));

    expect(lotacao.carga.origem).toBe('estimado');
    expect(lotacao.suporteEmCabecas.origem).toBe('estimado');
    expect(lotacao.saldoEmCabecas.origem).toBe('estimado');
  });

  it('pasto sem gado fica "vazio", com a área e o suporte da época', () => {
    expect(lotacaoDoPasto({ ...PASTO_35, gado: [] }, NA_SECA)).toEqual({
      situacao: 'vazio',
      areaEfetiva: 15.972,
      suporte: SUPORTE_DO_PASTO_17.naSeca,
    });
  });

  it('lote com zero cabeças não ocupa o pasto', () => {
    expect(lotacaoDoPasto({ ...PASTO_35, gado: [gado(0, 400)] }, NA_SECA).situacao).toBe('vazio');
  });

  it('D-917 · D-331 · pasto vedado na data sai da conta de suporte e o gado nele gera aviso', () => {
    expect(lotacaoDoPasto({ ...PASTO_35, vedacoes: [VEDADO_NA_SECA] }, NA_SECA)).toEqual({
      situacao: 'vedado',
      areaEfetiva: 15.972,
      cabecas: 87,
      avisos: [{ codigo: 'gado_em_pasto_vedado', cabecas: 87 }],
    });
  });

  it('D-917 · pasto vedado sem gado não gera aviso', () => {
    expect(lotacaoDoPasto({ ...PASTO_35, gado: [], vedacoes: [VEDADO_NA_SECA] }, NA_SECA)).toEqual({
      situacao: 'vedado',
      areaEfetiva: 15.972,
      cabecas: 0,
      avisos: [],
    });
  });

  it('D-917 · depois da data de fim da vedação o pasto volta para a conta', () => {
    expect(lotacaoDoPasto({ ...PASTO_35, vedacoes: [VEDADO_NA_SECA] }, NAS_AGUAS).situacao).toBe('ocupado');
  });
});

describe('D-914 · D-917 · cargaSuporteDaFazenda: cada pasto uma vez, com os pastos sem gado e sem os vedados', () => {
  it('CD-16 · fazenda na seca: carga 448,92 ÷ suporte 432,95 kg PV/ha = 103,7%, amarelo', () => {
    const fazenda = valorDaFazenda(PASTOS_DO_CD_16);

    expect(fazenda.cabecas).toBe(447);
    expect(fazenda.areaEfetivaEmUso).toBeCloseTo(323.695, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.carga.kgPvPorHa).toBeCloseTo(448.922597, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.carga.origem).toBe('pesagem');
    expect(fazenda.suporte).toBeCloseTo(432.953502, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.relacao.situacao === 'calculada' && fazenda.relacao.valor).toBeCloseTo(
      1.036884,
      CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
    );
    expect(fazenda.classificacao).toEqual({ faixa: 'amarelo', situacao: 'atencao' });
    expect(fazenda.avisos).toEqual([]);
  });

  it('CD-17 · o 82,3% verde do relatório da planilha não volta', () => {
    const fazenda = valorDaFazenda(PASTOS_DO_CD_16);

    expect(fazenda.relacao.situacao === 'calculada' && fazenda.relacao.valor).not.toBeCloseTo(0.823104, 3);
    expect(fazenda.classificacao.faixa).not.toBe('verde');
  });

  it('spec 0005 P-01 · dois lotes no mesmo pasto não contam o suporte duas vezes', () => {
    const umLoteSo = PASTOS_DO_CD_16.map((pasto, indice) =>
      indice === 0 ? { ...pasto, gado: [gado(146, 325.7260273972603)] } : pasto,
    );

    expect(valorDaFazenda(umLoteSo).suporte).toBe(valorDaFazenda(PASTOS_DO_CD_16).suporte);
    expect(valorDaFazenda(umLoteSo).relacao).toEqual(valorDaFazenda(PASTOS_DO_CD_16).relacao);
  });

  it('spec 0005 P-02 · pasto sem gado continua no suporte da fazenda', () => {
    const soOsOcupados = PASTOS_DO_CD_16.filter((pasto) => pasto.gado.length > 0);

    expect(valorDaFazenda(soOsOcupados).areaEfetivaEmUso).toBeCloseTo(
      5.994 + 4.3035 + 2.55 + 7.865 + 15.972,
      CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
    );
    expect(valorDaFazenda(PASTOS_DO_CD_16).areaEfetivaEmUso).toBeCloseTo(323.695, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('D-917 · pasto vedado sem gado sai da área e do suporte da fazenda', () => {
    const fazenda = valorDaFazenda(comVedacaoNoPasto(INDICE_DO_PASTO_36));

    expect(fazenda.areaEfetivaEmUso).toBeCloseTo(323.695 - 34.848, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.cabecas).toBe(447);
    expect(fazenda.avisos).toEqual([]);
  });

  it('D-917 · D-331 · o gado no pasto vedado continua na carga da fazenda e gera aviso', () => {
    const fazenda = valorDaFazenda(comVedacaoNoPasto(INDICE_DO_PASTO_35));

    expect(fazenda.cabecas).toBe(447);
    expect(fazenda.areaEfetivaEmUso).toBeCloseTo(307.723, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.carga.kgPvPorHa).toBeCloseTo(472.223396, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.suporte).toBeCloseTo(436.112393, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.relacao.situacao === 'calculada' && fazenda.relacao.valor).toBeCloseTo(
      1.082802,
      CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
    );
    expect(fazenda.avisos).toEqual([{ codigo: 'gado_em_pasto_vedado', cabecas: 87 }]);
  });

  it('D-917 · depois da data de fim da vedação o pasto volta para a conta da fazenda', () => {
    const fazenda = valorDaFazenda(comVedacaoNoPasto(INDICE_DO_PASTO_35), NAS_AGUAS);

    expect(fazenda.areaEfetivaEmUso).toBeCloseTo(323.695, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(fazenda.avisos).toEqual([]);
  });

  it('D-911 · CD-18 · nas águas a fazenda usa o suporte das águas, 698,44 kg PV/ha', () => {
    expect(valorDaFazenda(PASTOS_DO_CD_16, NAS_AGUAS).suporte).toBeCloseTo(
      698.439992,
      CASAS_DECIMAIS_DOS_CASOS_DOURADOS,
    );
  });

  it('D-043 · um lote com peso estimado deixa a carga da fazenda "≈ estimado"', () => {
    const comLoteEstimado = PASTOS_DO_CD_16.map((pasto, indice) =>
      indice === 23 ? { ...pasto, gado: [gado(8, 296, 'estimado')] } : pasto,
    );

    expect(valorDaFazenda(comLoteEstimado).carga.origem).toBe('estimado');
  });

  it('fazenda sem gado tem carga zero, relação zero e fica verde', () => {
    const fazenda = valorDaFazenda(PASTOS_DO_CD_16.map((pasto) => ({ ...pasto, gado: [] })));

    expect(fazenda.cabecas).toBe(0);
    expect(fazenda.carga).toEqual({ kgPvPorHa: 0, origem: 'pesagem' });
    expect(fazenda.relacao).toEqual({ situacao: 'calculada', valor: 0 });
    expect(fazenda.classificacao.faixa).toBe('verde');
  });

  it.each([
    ['sem pasto', []],
    ['com todos os pastos vedados', [{ ...PASTO_35, vedacoes: [VEDADO_NA_SECA] }]],
  ])('ENG-031 · fazenda %s não tem lotação: devolve o erro em vez de um número inventado', (_caso, pastos) => {
    expect(cargaSuporteDaFazenda(pastos, NA_SECA)).toEqual({
      ok: false,
      erro: { codigo: 'fazenda_sem_pasto_em_uso' },
    });
  });
});

describe('spec 0005 (3.7) · percentualDePastosDentroDoSuporte conta só os pastos ocupados (corrige P-14)', () => {
  const SUPORTE_DE_500 = suporteNasEpocasDeTeste({ nasAguas: 500, naSeca: 500, mediaDoAno: 500 });

  function pastoComCarga(quilosPorHectare: number): PastoNaLotacao {
    return {
      areaEfetiva: hectaresDeTeste(1),
      suporte: SUPORTE_DE_500,
      gado: [gado(quilosPorHectare / 50, 50)],
      vedacoes: [],
    };
  }

  const PASTO_VAZIO: PastoNaLotacao = { ...pastoComCarga(100), gado: [] };
  const PASTO_VEDADO: PastoNaLotacao = { ...pastoComCarga(600), vedacoes: [VEDADO_NA_SECA] };

  const CD_20_7_ACIMA_EM_17 = [
    ...Array.from({ length: 7 }, () => pastoComCarga(600)),
    ...Array.from({ length: 10 }, () => pastoComCarga(400)),
  ];

  const META_DE_90 = fracaoDeTeste(0.9);

  function percentual(pastos: ReadonlyArray<PastoNaLotacao>) {
    return percentualDePastosDentroDoSuporte(
      pastos.map((pasto) => lotacaoDoPasto(pasto, NA_SECA)),
      META_DE_90,
    );
  }

  it('CD-20 · 7 pastos acima de 110% em 17 ocupados dão 58,8%, abaixo da meta de 90%', () => {
    const indicador = sucessoDe(percentual(CD_20_7_ACIMA_EM_17));

    expect(indicador.percentual).toBeCloseTo(0.588235, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(indicador).toMatchObject({ abaixoDaMeta: true, pastosOcupados: 17, pastosAcimaDoSuporte: 7 });
  });

  it('spec 0005 P-14 · pasto vazio e pasto vedado não entram na conta nem sobem o indicador', () => {
    const resultado = percentual([
      ...CD_20_7_ACIMA_EM_17,
      ...Array.from({ length: 5 }, () => PASTO_VAZIO),
      PASTO_VEDADO,
    ]);

    expect(resultado.ok && resultado.valor.percentual).toBeCloseTo(0.588235, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
    expect(resultado.ok && resultado.valor.percentual).not.toBeCloseTo(15 / 22, 3);
    expect(resultado.ok && resultado.valor.pastosOcupados).toBe(17);
  });

  it('D-912 · pasto amarelo, a exatos 110%, ainda está dentro do suporte para o indicador', () => {
    const resultado = percentual([pastoComCarga(550), pastoComCarga(400)]);

    expect(resultado.ok && resultado.valor).toMatchObject({ percentual: 1, abaixoDaMeta: false });
  });

  it('9 de 10 pastos dentro atingem a meta de 90%', () => {
    const resultado = percentual([pastoComCarga(600), ...Array.from({ length: 9 }, () => pastoComCarga(400))]);

    expect(resultado.ok && resultado.valor).toMatchObject({ percentual: 0.9, abaixoDaMeta: false });
  });

  it('ENG-031 · sem pasto ocupado não há indicador: devolve o erro em vez de 100%', () => {
    expect(percentual([PASTO_VAZIO, PASTO_VEDADO])).toEqual({ ok: false, erro: { codigo: 'sem_pastos_ocupados' } });
  });
});
