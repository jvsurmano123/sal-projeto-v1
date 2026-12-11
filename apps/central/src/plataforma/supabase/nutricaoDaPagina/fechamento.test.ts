import { criarCabecas, criarGramasPorCabecaDia, criarMesDoAno } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { formulasDoFechamento, mapearFechamento, type EntradaDoFechamento } from './fechamento.ts';

const MES_DE_NOVEMBRO = criarMesDoAno(11);
const CABECAS = criarCabecas(100);
const CONSUMO = criarGramasPorCabecaDia(100);

if (!MES_DE_NOVEMBRO.ok || !CABECAS.ok || !CONSUMO.ok) throw new Error('fixture do PAN inválida');

const PAN = {
  ano: 2026,
  documento: { versoes: [], rascunho: null },
  versao: {
    ano: 2026,
    celulas: [
      {
        categoria: 'garrote' as const,
        mes: MES_DE_NOVEMBRO.valor,
        cabecas: CABECAS.valor,
        celula: { tipo: 'suplemento' as const, suplemento: 'sup-1', consumo: CONSUMO.valor },
      },
    ],
    suplementos: [],
  },
};

function entrada(sacos: number): EntradaDoFechamento {
  return {
    pan: null,
    lotes: [
      {
        id: 'lote-1',
        codigo: 'L-0001',
        nome: 'Vacas e garrotes',
        lote_composicao: [
          {
            cabecas: 60,
            categoria_id: 'cat-vaca',
            categoria_animal: { id: 'cat-vaca', codigo: 'vaca_com_cria', nome: 'Vaca com cria' },
          },
          {
            cabecas: 40,
            categoria_id: 'cat-garrote',
            categoria_animal: { id: 'cat-garrote', codigo: 'garrote', nome: 'Garrote' },
          },
        ],
        lote_cocho: [{ cocho_id: 'cocho-1', suplemento_id: 'sup-1', categorias_atendidas: [] }],
      },
    ],
    eventos: [
      {
        id: 'e1',
        dia_fato: '2026-11-10',
        registrado_em: '2026-11-10T08:00:00.000Z',
        sincronizado_em: '2026-11-10T08:01:00.000Z',
        situacao: 'aceito',
        payload: { loteId: 'lote-1', cochoId: 'cocho-1', suplementoId: 'sup-1', sacos },
      },
    ],
    pessoas: [],
    versoes: [],
    formulas: [],
    custos: [{ suplementoId: 'sup-1', porKgPago: null, porKgDaTabela: 2.8 }],
    nomesDeSuplemento: new Map([['sup-1', 'Mineral 80']]),
    hoje: '2026-11-30',
    pesoDoSacoPadrao: 30,
    mesEscolhido: { ano: 2026, mes: 11 },
    mesesDaFita: [
      { ano: 2026, mes: 10 },
      { ano: 2026, mes: 11 },
      { ano: 2026, mes: 12 },
    ],
    mesesFechados: [],
  };
}

describe('T-221 · fechamento de consumo (D-087 e D-088)', () => {
  it('calcula o consumo real e rateia o cocho por cabeça entre as categorias', () => {
    const resultado = mapearFechamento(entrada(10));

    expect(resultado.distribuidoKg).toBe(300);
    expect(resultado.sacos).toBe(10);
    expect(resultado.diasDoMes).toBe(30);
    expect(resultado.mes).toBe('novembro 2026');
    expect(resultado.categorias.map((categoria) => [categoria.id, categoria.cabecas, categoria.realGramas])).toEqual([
      ['vaca_com_cria', 60, 100],
      ['garrote', 40, 100],
    ]);
    expect(resultado.situacaoDoTotal).toBe('ok');
    expect(resultado.sugestao).toBeNull();
    expect(resultado.podeVerReais).toBe('nao');
    expect(resultado.completo).toBe('sim');
    expect(resultado.meses.map((mes) => mes.situacao)).toEqual(['rascunho', 'rascunho', 'em_curso']);
  });

  it('a categoria com suplemento no PAN carrega o id que a decisão da sugestão usa', () => {
    const resultado = mapearFechamento({ ...entrada(10), pan: PAN });

    expect(resultado.categorias.map((categoria) => [categoria.id, categoria.suplementoId])).toEqual([
      ['vaca_com_cria', null],
      ['garrote', 'sup-1'],
    ]);
    expect(resultado.origemDoCustoDoTotal).toBe('estimado');
    expect(resultado.categorias.find((categoria) => categoria.id === 'garrote')?.origemDoCusto).toBe('estimado');
  });

  it('sem distribuição não inventa consumo', () => {
    const resultado = mapearFechamento({ ...entrada(0), eventos: [] });
    expect(resultado.distribuidoKg).toBe(0);
    expect(resultado.categorias.every((categoria) => categoria.realGramas === 0)).toBe(true);
    expect(resultado.avisoDoPan).toBe('Sem PAN publicado para 2026');
  });

  it('o núcleo da fórmula é só o ingrediente de catálogo, não o sem insumo_fazenda', () => {
    const formulas = formulasDoFechamento([
      {
        suplemento_id: 'sup-1',
        formula_versao: [
          {
            numero: 1,
            vigente_desde: '2026-01-01',
            motivo: 'teste',
            formula_ingrediente: [
              { inclusao: 0.2, insumo_fazenda: null },
              { inclusao: 0.8, insumo_fazenda: { id: 'insumo-nucleo', nome: 'Núcleo', insumo_catalogo_id: 'cat-1' } },
            ],
          },
        ],
      },
    ]);
    expect(formulas[0]?.versao?.ingredientes.map((ingrediente) => ingrediente.doCatalogo)).toEqual([false, true]);
  });
});
