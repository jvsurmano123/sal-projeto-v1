import { describe, expect, it } from 'vitest';
import type { VersaoDoPan } from '../pan.ts';
import { calcularFechamentoDeConsumo, type EntradaDoFechamentoDeConsumo } from './index.ts';
import {
  cabecasDeTeste,
  gramasPorCabecaDiaDeTeste,
  mesDoAnoDeTeste,
  pesoDoSacoDeTeste,
  reaisPorKgDeTeste,
} from '../../testes/index.ts';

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

function entrada(
  alvo: number | null,
  sacos: number,
  tipos: ReadonlyMap<string, string> = new Map(),
): EntradaDoFechamentoDeConsumo {
  return {
    mes: 11,
    dias: 30,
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
    eventos: sacos === 0 ? [] : [{ payload: { loteId: 'lote-1', cochoId: 'cocho-1', suplementoId: 'sup-1', sacos } }],
    pan: alvo === null ? null : pan(alvo),
    formulas: [],
    tiposDeSuplemento: tipos,
    nomesDeSuplemento: new Map([['sup-1', 'Mineral 80']]),
    pesoDoSacoPadrao: 30,
  };
}

describe('D-993 · motor de derivados · fechamento de consumo', () => {
  it('calcula o consumo real e rateia o cocho por cabeça entre as categorias', () => {
    const resultado = calcularFechamentoDeConsumo(entrada(100, 10, new Map([['sup-1', 'mineral']])));

    expect(resultado.distribuidoKg).toBe(300);
    expect(resultado.categorias.map((categoria) => [categoria.id, categoria.cabecas, categoria.realGramas])).toEqual([
      ['vaca_com_cria', 60, 100],
      ['garrote', 40, 100],
    ]);
    expect(resultado.situacaoDoTotal).toBe('ok');
    expect(resultado.sugestao).toBeNull();
    expect(resultado.podeVerReais).toBe('sim');
    expect(resultado.categorias[0]?.custoRealCabDia).toBeCloseTo(0.28);
  });

  it('sem distribuição não inventa consumo', () => {
    const resultado = calcularFechamentoDeConsumo(entrada(null, 0));
    expect(resultado.distribuidoKg).toBe(0);
    expect(resultado.categorias.every((categoria) => categoria.realGramas === 0)).toBe(true);
    expect(resultado.podeVerReais).toBe('nao');
  });

  it('usa 15% de tolerância no mineral e 20% nas demais categorias', () => {
    const mineral = calcularFechamentoDeConsumo(entrada(120, 10, new Map([['sup-1', 'mineral']])));
    const padrao = calcularFechamentoDeConsumo(entrada(120, 10));
    const fora = calcularFechamentoDeConsumo(entrada(150, 10, new Map([['sup-1', 'mineral']])));

    expect(mineral.situacaoDoTotal).toBe('warning');
    expect(padrao.situacaoDoTotal).toBe('ok');
    expect(fora.situacaoDoTotal).toBe('danger');
  });

  it('sugere o ajuste da fórmula quando uma categoria fica fora', () => {
    const base = entrada(150, 10, new Map([['sup-1', 'mineral']]));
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
