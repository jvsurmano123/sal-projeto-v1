import { describe, expect, it } from 'vitest';
import { criarCabecas, criarGramasPorCabecaDia, criarMesDoAno } from '@central/dominio';
import { mapearFormulas, type LinhaDaFormulaDaPagina } from './formulas.ts';

const SUPLEMENTOS = [
  { id: 'sup-1', nome: 'Proteinado 0,1%', consumo_referencia_g: 340 },
  { id: 'sup-2', nome: 'Sal comum', consumo_referencia_g: 60 },
];

const FORMULAS: ReadonlyArray<LinhaDaFormulaDaPagina> = [
  {
    suplemento_id: 'sup-1',
    formula_versao: [
      {
        numero: 2,
        vigente_desde: '2026-10-12',
        motivo: 'ajuste aceito',
        formula_ingrediente: [
          {
            inclusao: 0.1,
            insumo_fazenda: { id: 'insumo-1', nome: 'Núcleo Recria 40', insumo_catalogo_id: 'catalogo-1' },
          },
          { inclusao: 0.9, insumo_fazenda: { id: 'insumo-2', nome: 'Milho moído', insumo_catalogo_id: null } },
        ],
      },
      {
        numero: 1,
        vigente_desde: '2026-01-02',
        motivo: 'migrada',
        formula_ingrediente: [],
      },
    ],
  },
];

const LOTES = [
  { id: 'lote-1', codigo: 'L-0007', nome: 'Garrotes Mata', lote_cocho: [{ suplemento_id: 'sup-1' }] },
  { id: 'lote-2', codigo: 'L-0011', nome: 'Novilhas', lote_cocho: [{ suplemento_id: 'sup-2' }] },
];

const INSUMOS = [
  { id: 'insumo-1', nome: 'Núcleo Recria 40', tipo: 'nucleo', insumo_catalogo_id: 'catalogo-1' },
  { id: 'insumo-2', nome: 'Milho moído', tipo: 'ingrediente', insumo_catalogo_id: null },
  { id: 'insumo-3', nome: 'Vacina', tipo: 'sanidade', insumo_catalogo_id: null },
  { id: 'insumo-4', nome: 'Semente', tipo: 'pastagem', insumo_catalogo_id: null },
];

const CABECAS = criarCabecas(100);
const CONSUMO = criarGramasPorCabecaDia(340);
const MES = criarMesDoAno(11);

if (!CABECAS.ok || !CONSUMO.ok || !MES.ok) throw new Error('fixture do PAN inválida');

const PAN = {
  ano: 2026,
  documento: { versoes: [], rascunho: null },
  versao: {
    ano: 2026,
    celulas: [
      {
        categoria: 'garrote' as const,
        mes: MES.valor,
        cabecas: CABECAS.valor,
        celula: { tipo: 'suplemento' as const, suplemento: 'sup-1', consumo: CONSUMO.valor },
      },
    ],
    suplementos: [],
  },
};

describe('T-222 · fórmulas e versões lidas do banco', () => {
  it('usa a última versão da fórmula, separa catálogo de estoque e marca uso no PAN', () => {
    const resultado = mapearFormulas({
      suplementos: SUPLEMENTOS,
      formulas: FORMULAS,
      lotes: LOTES,
      pan: PAN,
      insumos: INSUMOS,
    });

    expect(resultado.suplementos[0]).toMatchObject({
      id: 'sup-1',
      nome: 'Proteinado 0,1%',
      referenciaGramas: 340,
      versao: 2,
      valeDesde: '12/10',
      lotes: ['L-0007 Garrotes Mata'],
      usadoEmPanPublicado: 'sim',
    });
    expect(resultado.suplementos[0]?.ingredientes).toEqual([
      { insumoFazendaId: 'insumo-1', nome: 'Núcleo Recria 40', origem: 'catalogo', kgPorT: 100 },
      { insumoFazendaId: 'insumo-2', nome: 'Milho moído', origem: 'estoque', kgPorT: 900 },
    ]);
    expect(resultado.suplementos[1]).toMatchObject({ versao: 1, usadoEmPanPublicado: 'nao', ingredientes: [] });
    expect(resultado.consumoPadraoGramas).toBe(200);
    expect(resultado.lotesDaFazenda).toEqual([
      { id: 'lote-1', nome: 'L-0007 Garrotes Mata' },
      { id: 'lote-2', nome: 'L-0011 Novilhas' },
    ]);
    const esperados = [
      { id: 'insumo-1', nome: 'Núcleo Recria 40', origem: 'catalogo' },
      { id: 'insumo-2', nome: 'Milho moído', origem: 'estoque' },
    ];
    expect(resultado.insumosDaFazenda).toEqual(esperados);
    const vazio = mapearFormulas({ suplementos: [], formulas: [], lotes: [], pan: null, insumos: INSUMOS });
    expect(vazio.suplementos).toEqual([]);
    expect(vazio.insumosDaFazenda).toEqual(esperados);
  });
});
