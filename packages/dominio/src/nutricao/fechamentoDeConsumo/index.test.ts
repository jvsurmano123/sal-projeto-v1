import { describe, expect, it } from 'vitest';
import type { VersaoDoPan } from '../pan.ts';
import { versaoVigenteNoDia } from '../../documento-versionado/index.ts';
import {
  cabecasDeTeste,
  diaDeTeste,
  gramasPorCabecaDiaDeTeste,
  mesDoAnoDeTeste,
  pesoDoSacoDeTeste,
  reaisPorKgDeTeste,
} from '../../testes/index.ts';
import {
  calcularFechamentoDeConsumo,
  type CustoDoSuplementoNoFechamento,
  type EntradaDoFechamentoDeConsumo,
  type FaixaDeToleranciaDoPadrao,
} from './index.ts';
import type { DocumentoDoPan } from '../publicacaoDoPan.ts';

function pan(alvo: number): VersaoDoPan {
  const consumo = gramasPorCabecaDiaDeTeste(alvo);
  return {
    ano: 2026,
    celulas: [
      {
        categoria: 'vaca_com_cria',
        mes: mesDoAnoDeTeste(11),
        cabecas: cabecasDeTeste(60),
        celula: { tipo: 'suplemento', suplemento: 'sup-1', consumo },
      },
      {
        categoria: 'garrote',
        mes: mesDoAnoDeTeste(11),
        cabecas: cabecasDeTeste(40),
        celula: { tipo: 'suplemento', suplemento: 'sup-1', consumo },
      },
    ],
    suplementos: [{ suplemento: 'sup-1', pesoDoSaco: pesoDoSacoDeTeste(30), custoPorKg: reaisPorKgDeTeste(2.8) }],
  };
}

type Cenario = {
  readonly alvo?: number | null;
  readonly sacos?: number;
  readonly custos?: ReadonlyArray<CustoDoSuplementoNoFechamento>;
  readonly faixas?: ReadonlyArray<FaixaDeToleranciaDoPadrao>;
  readonly toleranciaPadraoPct?: number;
  readonly distribuicaoPendente?: boolean;
  readonly dias?: number;
};

function eventosDe(sacos: number) {
  return sacos === 0 ? [] : [{ payload: { loteId: 'lote-1', cochoId: 'cocho-1', suplementoId: 'sup-1', sacos } }];
}

function entrada({
  alvo = 100,
  sacos = 10,
  custos = [{ suplementoId: 'sup-1', porKgPago: 4, porKgDaTabela: 2.8 }],
  faixas = [],
  toleranciaPadraoPct = 20,
  distribuicaoPendente = false,
  dias = 30,
}: Cenario = {}): EntradaDoFechamentoDeConsumo {
  return {
    mes: 11,
    dias,
    lotes: [
      {
        id: 'lote-1',
        codigo: 'L-0001',
        nome: 'Vacas e garrotes',
        composicao: [
          { cabecas: 60, categoria: { id: 'cat-vaca', codigo: 'vaca_com_cria', nome: 'Vaca com cria' } },
          { cabecas: 40, categoria: { id: 'cat-garrote', codigo: 'garrote', nome: 'Garrote' } },
        ],
        cochos: [{ cochoId: 'cocho-1', suplementoId: 'sup-1', categoriasAtendidas: [] }],
      },
    ],
    eventos: eventosDe(sacos),
    pan: alvo === null ? null : pan(alvo),
    formulas: [],
    nomesDeSuplemento: new Map([['sup-1', 'Mineral 80']]),
    pesoDoSacoPadrao: 30,
    custos,
    faixasDeTolerancia: faixas,
    toleranciaPadraoPct,
    distribuicaoPendente,
  };
}

describe('D-993 · motor de derivados · fechamento de consumo', () => {
  it('calcula o consumo real e rateia o cocho por cabeça entre as categorias', () => {
    const resultado = calcularFechamentoDeConsumo(entrada());

    expect(resultado.distribuidoKg).toBe(300);
    expect(resultado.categorias.map((categoria) => [categoria.id, categoria.cabecas, categoria.realGramas])).toEqual([
      ['vaca_com_cria', 60, 100],
      ['garrote', 40, 100],
    ]);
    expect(resultado.situacaoDoTotal).toBe('ok');
    expect(resultado.sugestao).toBeNull();
    expect(resultado.podeVerReais).toBe('sim');
    expect(resultado.categorias[0]?.custoRealCabDia).toBeCloseTo(0.4);
  });

  it('sem distribuição não inventa consumo', () => {
    const resultado = calcularFechamentoDeConsumo(entrada({ alvo: null, sacos: 0 }));
    expect(resultado.distribuidoKg).toBe(0);
    expect(resultado.categorias.every((categoria) => categoria.realGramas === 0)).toBe(true);
    expect(resultado.podeVerReais).toBe('nao');
  });

  it('sugere o ajuste da fórmula quando uma categoria fica fora', () => {
    const base = entrada({ alvo: 150 });
    const resultado = calcularFechamentoDeConsumo({
      ...base,
      formulas: [
        {
          suplementoId: 'sup-1',
          versao: {
            numero: 1,
            ingredientes: [
              { nome: 'Núcleo', inclusao: 0.5, doCatalogo: true },
              { nome: 'Milho', inclusao: 0.5, doCatalogo: false },
            ],
          },
        },
      ],
    });

    expect(resultado.sugestao).toMatchObject({
      categoriaId: 'vaca_com_cria',
      suplemento: 'Mineral 80',
      nucleoGramasPorCabeca: 150,
      nucleoDePct: 50,
      nucleoParaPct: 75,
      versaoNova: 2,
      ingredientes: [
        { nome: 'Núcleo', deKgPorT: 500, paraKgPorT: 750 },
        { nome: 'Milho', deKgPorT: 500, paraKgPorT: 250 },
      ],
    });
  });
});

describe('D-089 · a tolerância do desvio vem do padrão, por suplemento', () => {
  const MINERAL_80: FaixaDeToleranciaDoPadrao = { suplemento: 'Mineral 80', minimo: 60, maximo: 120 };

  it('usa a faixa publicada: 33% de desvio cabe nos 60% que a faixa do mineral permite', () => {
    const resultado = calcularFechamentoDeConsumo(entrada({ alvo: 150, faixas: [MINERAL_80] }));

    expect(resultado.categorias[0]?.toleranciaPct).toBe(60);
    expect(resultado.situacaoDoTotal).toBe('ok');
  });

  it('sem faixa para o suplemento, cai na tolerância padrão e o desvio vira aviso', () => {
    const resultado = calcularFechamentoDeConsumo(entrada({ alvo: 150, toleranciaPadraoPct: 20 }));

    expect(resultado.categorias[0]?.toleranciaPct).toBe(20);
    expect(resultado.situacaoDoTotal).toBe('warning');
  });

  it('desvio muito acima da tolerância padrão vira perigo', () => {
    const resultado = calcularFechamentoDeConsumo(entrada({ alvo: 200, toleranciaPadraoPct: 20 }));

    expect(resultado.situacaoDoTotal).toBe('danger');
  });
});

describe('D-092 · D-324 · D-966 · custo pago contra estimado pela tabela', () => {
  it('com compra lançada, o custo do mês é real', () => {
    const resultado = calcularFechamentoDeConsumo(
      entrada({ custos: [{ suplementoId: 'sup-1', porKgPago: 4, porKgDaTabela: 2.8 }] }),
    );

    expect(resultado.categorias[0]?.custoRealCabDia).toBeCloseTo(0.4);
    expect(resultado.categorias[0]?.custoPlanejadoCabDia).toBeCloseTo(0.28);
    expect(resultado.categorias[0]?.origemDoCusto).toBe('real');
    expect(resultado.origemDoCustoDoTotal).toBe('real');
  });

  it('sem compra lançada, usa a tabela do consultor e marca custo estimado', () => {
    const resultado = calcularFechamentoDeConsumo(
      entrada({ custos: [{ suplementoId: 'sup-1', porKgPago: null, porKgDaTabela: 2.8 }] }),
    );

    expect(resultado.categorias[0]?.custoRealCabDia).toBeCloseTo(0.28);
    expect(resultado.categorias[0]?.origemDoCusto).toBe('estimado');
    expect(resultado.origemDoCustoDoTotal).toBe('estimado');
  });

  it('a compra com preço troca o estimado pelo real', () => {
    const antes = calcularFechamentoDeConsumo(
      entrada({ custos: [{ suplementoId: 'sup-1', porKgPago: null, porKgDaTabela: 2.8 }] }),
    );
    const depois = calcularFechamentoDeConsumo(
      entrada({ custos: [{ suplementoId: 'sup-1', porKgPago: 3.5, porKgDaTabela: 2.8 }] }),
    );

    expect([antes.origemDoCustoDoTotal, depois.origemDoCustoDoTotal]).toEqual(['estimado', 'real']);
    expect(depois.categorias[0]?.custoRealCabDia).toBeCloseTo(0.35);
  });

  it('sem preço nenhum o custo fica sem base, nunca R$ 0 apresentado como real', () => {
    const resultado = calcularFechamentoDeConsumo(
      entrada({ custos: [{ suplementoId: 'sup-1', porKgPago: null, porKgDaTabela: null }] }),
    );

    expect(resultado.categorias[0]?.origemDoCusto).toBe('sem_base');
    expect(resultado.categorias[0]?.custoRealCabDia).toBe(0);
    expect(resultado.origemDoCustoDoTotal).toBe('sem_base');
    expect(resultado.podeVerReais).toBe('nao');
  });
});

describe('D-877 · fechamento com distribuição pendente', () => {
  it('calcula assim mesmo e marca incompleto', () => {
    const resultado = calcularFechamentoDeConsumo(entrada({ distribuicaoPendente: true }));

    expect(resultado.distribuidoKg).toBe(300);
    expect(resultado.completo).toBe('nao');
  });

  it('sem pendência, o fechamento é completo', () => {
    expect(calcularFechamentoDeConsumo(entrada()).completo).toBe('sim');
  });
});

describe('D-303 · o mês mede contra a versão do PAN vigente nele, não a última publicada', () => {
  function versao(numero: number, vigenteDesde: string): DocumentoDoPan['versoes'][number] {
    return {
      numero,
      conteudo: pan(100),
      vigenteDesde: diaDeTeste(vigenteDesde),
      versoesUsadas: { padroes: [], regra: 1 },
    };
  }

  const documento: DocumentoDoPan = {
    versoes: [versao(1, '2026-10-01'), versao(2, '2026-12-05')],
    rascunho: null,
  };

  it('novembro usa a v1, publicada antes do mês, e ignora a v2 publicada em dezembro', () => {
    expect(versaoVigenteNoDia(documento, diaDeTeste('2026-11-30'))?.numero).toBe(1);
  });

  it('dezembro já usa a v2', () => {
    expect(versaoVigenteNoDia(documento, diaDeTeste('2026-12-31'))?.numero).toBe(2);
  });
});

describe('D-093 · recálculo com dado atrasado', () => {
  it('o mesmo mês recalculado com o lançamento que chegou depois soma o consumo novo', () => {
    const antes = calcularFechamentoDeConsumo(entrada({ sacos: 10 }));
    const depois = calcularFechamentoDeConsumo({
      ...entrada({ sacos: 10 }),
      eventos: [...entrada({ sacos: 10 }).eventos, { payload: { loteId: 'lote-1', cochoId: 'cocho-1', sacos: 2 } }],
    });

    expect(antes.distribuidoKg).toBe(300);
    expect(depois.distribuidoKg).toBe(360);
    expect(depois.categorias[0]?.realGramas).toBe(120);
  });
});
