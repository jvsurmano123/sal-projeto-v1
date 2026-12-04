import { describe, expect, it } from 'vitest';
import type { LinhaDoEventoDaPagina } from './linhas.ts';
import { mapearComprasEVendas } from './compras.ts';

function evento(
  parcial: Partial<LinhaDoEventoDaPagina> & Pick<LinhaDoEventoDaPagina, 'id' | 'tipo' | 'payload'>,
): LinhaDoEventoDaPagina {
  return {
    dia_fato: '2026-10-14',
    registrado_em: '2026-10-14T10:00:00.000Z',
    autor_id: 'usuario-1',
    situacao: 'aceito',
    corrige_evento_id: null,
    anula_evento_id: null,
    ...parcial,
  };
}

const LOTES = [{ id: 'lote-1', codigo: 'L-0012', nome: 'Bois magros', local_tipo: 'pasto', local_id: 'pasto-1' }];

describe('T-216 · compras e vendas calculadas dos eventos (D-073)', () => {
  it('lê compra com peso das linhas e venda com peso vivo do evento', () => {
    const resultado = mapearComprasEVendas(
      [
        evento({
          id: 'e1',
          tipo: 'compra',
          payload: {
            loteId: 'lote-1',
            gta: '123',
            linhas: [
              { cabecas: 100, pesoMedioKg: 360 },
              { cabecas: 120, pesoMedioKg: 380 },
            ],
          },
        }),
        evento({
          id: 'e2',
          tipo: 'venda',
          dia_fato: '2026-11-22',
          payload: { loteId: 'lote-1', pesoVivoKg: 19_800, gta: null, linhas: [{ cabecas: 100 }] },
        }),
        evento({ id: 'e3', tipo: 'morte', payload: { loteId: 'lote-1', cabecas: 1 } }),
      ],
      LOTES,
    );

    expect(resultado.operacoes).toHaveLength(2);
    expect(resultado.operacoes[0]).toMatchObject({
      tipo: 'Compra',
      lote: 'L-0012 · Bois magros',
      cabecas: 220,
      pesoMedioKg: 371,
      precoArroba: null,
      precoPorAnimal: null,
      documento: 'GTA 123',
      aprovada: 'sim',
    });
    expect(resultado.operacoes[1]).toMatchObject({ tipo: 'Venda', cabecas: 100, pesoMedioKg: 198, documento: '—' });
    expect(resultado.meses).toHaveLength(12);
    expect(resultado.periodos).toEqual(['2026 · todos os retiros']);
  });

  it('sem operações devolve período neutro e nenhuma linha', () => {
    const resultado = mapearComprasEVendas([], LOTES);
    expect(resultado.operacoes).toEqual([]);
    expect(resultado.periodos).toEqual(['Todos os anos']);
  });
});
