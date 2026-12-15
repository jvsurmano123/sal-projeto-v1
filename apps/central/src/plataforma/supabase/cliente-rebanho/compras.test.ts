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
      'sim',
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
    expect(resultado.periodos).toEqual([{ ano: '2026', rotulo: '2026 · todos os retiros' }]);
    expect(resultado.podeVerReais).toBe('sim');
  });

  it('sem operações devolve período neutro e nenhuma linha', () => {
    const resultado = mapearComprasEVendas([], LOTES, 'nao');
    expect(resultado.operacoes).toEqual([]);
    expect(resultado.periodos).toEqual([{ ano: null, rotulo: 'Todos os anos' }]);
  });

  it('com mais de um ano, oferece cada ano do mais recente e "Todos os anos", e cada operação leva o seu ano', () => {
    const resultado = mapearComprasEVendas(
      [
        evento({ id: 'e1', tipo: 'compra', dia_fato: '2025-03-02', payload: { loteId: 'lote-1', linhas: [] } }),
        evento({ id: 'e2', tipo: 'venda', dia_fato: '2026-04-02', payload: { loteId: 'lote-1', linhas: [] } }),
      ],
      LOTES,
      'nao',
    );
    expect(resultado.periodos).toEqual([
      { ano: '2026', rotulo: '2026 · todos os retiros' },
      { ano: '2025', rotulo: '2025 · todos os retiros' },
      { ano: null, rotulo: 'Todos os anos' },
    ]);
    expect(resultado.operacoes.map((operacao) => operacao.ano)).toEqual(['2025', '2026']);
    expect(resultado.podeVerReais).toBe('nao');
    expect(resultado.operacoes.every((operacao) => operacao.precoArroba === null && operacao.frete === null)).toBe(
      true,
    );
  });
});
