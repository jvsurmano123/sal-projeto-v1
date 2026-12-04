import { describe, expect, it } from 'vitest';
import { mapearFechamento, type EntradaDoFechamento } from './fechamento.ts';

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
    tiposDeSuplemento: new Map([['sup-1', 'mineral']]),
    nomesDeSuplemento: new Map([['sup-1', 'Mineral 80']]),
    hoje: '2026-11-30',
    pesoDoSacoPadrao: 30,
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
  });

  it('sem distribuição não inventa consumo', () => {
    const resultado = mapearFechamento({ ...entrada(0), eventos: [] });
    expect(resultado.distribuidoKg).toBe(0);
    expect(resultado.categorias.every((categoria) => categoria.realGramas === 0)).toBe(true);
  });
});
