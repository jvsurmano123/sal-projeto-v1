import { describe, expect, it } from 'vitest';
import { cabecasDeTeste, curvaDeGanhoDeTeste, mesDoAnoDeTeste, pesoMedioDeTeste } from '../testes/index.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';
import type { OrigemDoPeso } from '../rebanho/pesoMedio.ts';
import type { CurvaDeGanho } from './curvaDeGanho.ts';
import {
  ganhoDoMes,
  pesoMedioProjetadoNoMes,
  projetarPeso,
  VERSAO_REGRA_DA_PROJECAO_DE_PESO,
  type MesDaProjecao,
  type ProjecaoDePeso,
} from './projecaoDePeso.ts';

const DISTRIBUICAO_DA_SPEC_0005 = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

const BOI = curvaDeGanhoDeTeste({
  ganhoAnualPorCabeca: 5.5,
  pesoDeSaidaEmQuilos: 525,
  distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005,
});

const DESPONTE = curvaDeGanhoDeTeste({
  ganhoAnualPorCabeca: 7.5,
  pesoDeSaidaEmQuilos: 525,
  distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005,
});

const REPASSE = curvaDeGanhoDeTeste({
  ganhoAnualPorCabeca: 6,
  pesoDeSaidaEmQuilos: 525,
  distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005,
});

const JANEIRO = mesDoAnoDeTeste(1);

type PartidaDeTeste = {
  readonly quilos: number;
  readonly curva: CurvaDeGanho | null;
  readonly quantidadeDeMeses: number;
  readonly origem?: OrigemDoPeso;
  readonly mesInicial?: MesDoAno;
};

function projecaoValida({
  quilos,
  curva,
  quantidadeDeMeses,
  origem = 'pesagem',
  mesInicial = JANEIRO,
}: PartidaDeTeste): ProjecaoDePeso {
  const resultado = projetarPeso({
    pesoInicial: pesoMedioDeTeste(quilos, origem),
    curva,
    mesInicial,
    quantidadeDeMeses,
  });
  if (!resultado.ok) {
    throw new Error(`projeção inválida: ${resultado.erro.codigo}`);
  }
  return resultado.valor;
}

function quilosDoMes(mes: MesDaProjecao | undefined): number | null {
  return mes !== undefined && mes.situacao !== 'saiu' ? mes.peso.quilos : null;
}

describe('D-915 · CD-21 · ganhoDoMes usa 30 kg por arroba', () => {
  it('Repasse em janeiro: 6,0 @/ano × 16% = 0,96 @ = 28,8 kg no mês (a planilha dava 29,20 kg com 30,42)', () => {
    const ganho = ganhoDoMes(REPASSE, JANEIRO);

    expect(ganho.arrobas).toBeCloseTo(0.96, 9);
    expect(ganho.quilos).toBeCloseTo(28.8, 9);
    expect(ganho.quilos).not.toBeCloseTo(29.2032, 2);
  });

  it('CD-21 · GMD de janeiro do Repasse é 0,947 kg/dia (28,8 kg em 30,42 dias)', () => {
    expect(ganhoDoMes(REPASSE, JANEIRO).gmdEmQuilosPorDia).toBeCloseTo(0.946746, 6);
  });

  it('setembro (0% na curva) não tem ganho', () => {
    expect(ganhoDoMes(REPASSE, mesDoAnoDeTeste(9))).toEqual({ arrobas: 0, quilos: 0, gmdEmQuilosPorDia: 0 });
  });

  it('dezembro usa a 12ª fração da curva: 6,0 × 15% = 0,9 @ = 27 kg', () => {
    expect(ganhoDoMes(REPASSE, mesDoAnoDeTeste(12)).quilos).toBeCloseTo(27, 9);
  });
});

describe('D-915 · CD-23 (BF-03) · projetarPeso do Boi de 450 kg em janeiro', () => {
  const projecao = projecaoValida({ quilos: 450, curva: BOI, quantidadeDeMeses: 12 });

  it('450,0 → 476,4 → 506,1 → 530,85 kg e sai no mês 3 (abril), não 531,98 da planilha', () => {
    expect(projecao.meses.slice(0, 4).map(quilosDoMes)).toEqual([
      450,
      expect.closeTo(476.4, 9),
      expect.closeTo(506.1, 9),
      expect.closeTo(530.85, 9),
    ]);
    expect(projecao.indiceDeSaida).toBe(3);
  });

  it('o mês 3 é o mês de saída e os meses seguintes ficam como "saiu", sem peso', () => {
    expect(projecao.meses.map((mes) => mes.situacao)).toEqual([
      'no_rebanho',
      'no_rebanho',
      'no_rebanho',
      'saida',
      ...Array.from({ length: 8 }, () => 'saiu'),
    ]);
  });

  it('cada mês da projeção traz o índice e o mês do calendário', () => {
    expect(projecao.meses.map((mes) => [mes.indice, mes.mes])).toEqual(
      Array.from({ length: 12 }, (_, indice) => [indice, indice + 1]),
    );
  });
});

describe('D-915 · CD-22 (BF-08) · projetarPeso do Desponte de 306 kg em janeiro', () => {
  const projecao = projecaoValida({ quilos: 306, curva: DESPONTE, quantidadeDeMeses: 13 });

  it('342,0 → 382,5 → 416,25 … e chega a 531,0 kg no mês 12, quando sai', () => {
    expect(projecao.meses.slice(1, 4).map(quilosDoMes)).toEqual([
      expect.closeTo(342, 9),
      expect.closeTo(382.5, 9),
      expect.closeTo(416.25, 9),
    ]);
    expect(quilosDoMes(projecao.meses[11])).toBeCloseTo(497.25, 9);
    expect(quilosDoMes(projecao.meses[12])).toBeCloseTo(531, 9);
    expect(projecao.meses[12]?.situacao).toBe('saida');
    expect(projecao.indiceDeSaida).toBe(12);
  });

  it('setembro (0%) repete o peso de agosto no mês seguinte', () => {
    expect(quilosDoMes(projecao.meses[9])).toBeCloseTo(quilosDoMes(projecao.meses[8]) ?? Number.NaN, 9);
  });
});

describe('D-915 · CD-24 (BF-09) · projetarPeso do Repasse de 240 kg em janeiro', () => {
  const projecao = projecaoValida({ quilos: 240, curva: REPASSE, quantidadeDeMeses: 18 });

  it('pesa 524,4 kg no mês 16 (< 525) e 535,2 kg no mês 17: sai no mês 17 (a planilha dizia 16)', () => {
    expect(quilosDoMes(projecao.meses[16])).toBeCloseTo(524.4, 9);
    expect(projecao.meses[16]?.situacao).toBe('no_rebanho');
    expect(quilosDoMes(projecao.meses[17])).toBeCloseTo(535.2, 9);
    expect(projecao.meses[17]?.situacao).toBe('saida');
    expect(projecao.indiceDeSaida).toBe(17);
  });

  it('a curva volta a janeiro depois de dezembro: o mês 12 é janeiro de novo e pesa 240 + 180 kg do ano', () => {
    expect(projecao.meses[12]?.mes).toBe(1);
    expect(quilosDoMes(projecao.meses[12])).toBeCloseTo(420, 9);
    expect(projecao.meses[17]?.mes).toBe(6);
  });

  it('sem chegar ao peso de saída no horizonte, não há mês de saída', () => {
    const curta = projecaoValida({ quilos: 240, curva: REPASSE, quantidadeDeMeses: 12 });

    expect(curta.indiceDeSaida).toBeNull();
    expect(curta.meses.every((mes) => mes.situacao === 'no_rebanho')).toBe(true);
  });
});

describe('spec 0005 (3.8) · a curva começa no mês do calendário da partida', () => {
  it('Boi de 450 kg que parte em outubro ganha 4%, 9%, 15% e 16%: 456,6 → 471,45 → 496,2 → 522,6', () => {
    const projecao = projecaoValida({
      quilos: 450,
      curva: BOI,
      quantidadeDeMeses: 6,
      origem: 'pesagem',
      mesInicial: mesDoAnoDeTeste(10),
    });

    expect(projecao.meses.map((mes) => mes.mes)).toEqual([10, 11, 12, 1, 2, 3]);
    expect(projecao.meses.slice(0, 5).map(quilosDoMes)).toEqual([
      450,
      expect.closeTo(456.6, 9),
      expect.closeTo(471.45, 9),
      expect.closeTo(496.2, 9),
      expect.closeTo(522.6, 9),
    ]);
    expect(projecao.indiceDeSaida).toBe(5);
  });

  it('lote que já parte no peso de saída sai no mês 0', () => {
    const projecao = projecaoValida({ quilos: 525, curva: BOI, quantidadeDeMeses: 3 });

    expect(projecao.indiceDeSaida).toBe(0);
    expect(projecao.meses.map((mes) => mes.situacao)).toEqual(['saida', 'saiu', 'saiu']);
  });
});

describe('spec 0006 F-04 · lote sem curva de ganho mantém o peso de hoje', () => {
  it('vaca de 420 kg sem curva fica com 420 kg em todos os meses e nunca sai', () => {
    const projecao = projecaoValida({ quilos: 420, curva: null, quantidadeDeMeses: 4 });

    expect(projecao.meses.map(quilosDoMes)).toEqual([420, 420, 420, 420]);
    expect(projecao.meses.map((mes) => mes.situacao)).toEqual(['no_rebanho', 'no_rebanho', 'no_rebanho', 'no_rebanho']);
    expect(projecao.indiceDeSaida).toBeNull();
  });
});

describe('D-043 · peso projetado a partir de peso estimado sai estimado', () => {
  it('Boi de 450 kg estimado: todos os pesos projetados, inclusive o de saída, são estimados', () => {
    const projecao = projecaoValida({ quilos: 450, curva: BOI, quantidadeDeMeses: 5, origem: 'estimado' });

    expect(projecao.meses.flatMap((mes) => (mes.situacao === 'saiu' ? [] : [mes.peso.origem]))).toEqual([
      'estimado',
      'estimado',
      'estimado',
      'estimado',
    ]);
  });

  it('com pesagem, a projeção continua "pesagem"', () => {
    const projecao = projecaoValida({ quilos: 420, curva: null, quantidadeDeMeses: 2 });

    expect(projecao.meses.map((mes) => (mes.situacao === 'saiu' ? null : mes.peso.origem))).toEqual([
      'pesagem',
      'pesagem',
    ]);
  });
});

describe('projetarPeso recusa horizonte inválido', () => {
  it.each([
    ['zero meses', 0],
    ['meses fracionados', 1.5],
    ['meses negativos', -3],
    ['NaN', Number.NaN],
  ])('recusa %s', (_caso, quantidadeDeMeses) => {
    expect(
      projetarPeso({
        pesoInicial: pesoMedioDeTeste(450, 'pesagem'),
        curva: BOI,
        mesInicial: JANEIRO,
        quantidadeDeMeses,
      }),
    ).toEqual({ ok: false, erro: { codigo: 'quantidade_de_meses_invalida', informado: quantidadeDeMeses } });
  });
});

describe('spec 0005 P-06 · lote que já saiu não entra na média de peso dos meses seguintes', () => {
  const boi = {
    cabecas: cabecasDeTeste(20),
    projecao: projecaoValida({ quilos: 450, curva: BOI, quantidadeDeMeses: 6 }),
  };
  const vacas = {
    cabecas: cabecasDeTeste(80),
    projecao: projecaoValida({ quilos: 420, curva: null, quantidadeDeMeses: 6 }),
  };

  it('antes da saída, a média pondera os dois lotes: (20 × 506,1 + 80 × 420) ÷ 100 = 437,22 kg no mês 2', () => {
    const resultado = pesoMedioProjetadoNoMes([boi, vacas], 2);

    expect(resultado.ok && resultado.valor.cabecas).toBe(100);
    expect(resultado.ok && resultado.valor.pesoMedio.quilos).toBeCloseTo(437.22, 9);
  });

  it('no mês de saída e depois, os bois não contam (nem como 0 kg): a média fica em 420 kg', () => {
    for (const indice of [3, 4, 5]) {
      const resultado = pesoMedioProjetadoNoMes([boi, vacas], indice);

      expect(resultado.ok && resultado.valor.cabecas).toBe(80);
      expect(resultado.ok && resultado.valor.pesoMedio.quilos).toBe(420);
    }
  });

  it('mês sem nenhum lote no rebanho não tem peso médio', () => {
    expect(pesoMedioProjetadoNoMes([boi], 4)).toEqual({ ok: false, erro: { codigo: 'sem_cabecas' } });
  });

  it('mês fora do horizonte da projeção não conta o lote', () => {
    expect(pesoMedioProjetadoNoMes([vacas], 6)).toEqual({ ok: false, erro: { codigo: 'sem_cabecas' } });
  });

  it('D-043 · a média com um lote estimado sai estimada', () => {
    const estimado = {
      cabecas: cabecasDeTeste(10),
      projecao: projecaoValida({ quilos: 300, curva: null, quantidadeDeMeses: 6, origem: 'estimado' }),
    };
    const resultado = pesoMedioProjetadoNoMes([vacas, estimado], 0);

    expect(resultado.ok && resultado.valor.pesoMedio.origem).toBe('estimado');
  });
});

describe('ENG-027 · versão da regra da projeção de peso', () => {
  it('a projeção de peso está na versão 1 da regra (30 kg/@, D-915; CD-21 a CD-24 refeitos)', () => {
    expect(VERSAO_REGRA_DA_PROJECAO_DE_PESO).toBe(1);
  });
});
