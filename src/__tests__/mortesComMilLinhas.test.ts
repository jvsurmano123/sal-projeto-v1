import { describe, it, expect, vi } from 'vitest';
import { mockSupabase } from './setup';
import { carregarMovimentosDoServidor } from '@/features/dashboard/hooks/movimentosDoRebanho';
import { mortalityService } from '@/features/mortality/services/mortalityService';

const LIMITE_DO_POSTGREST = 1000;
const MORTES = 1500;

function respostaComCorte(linhas: unknown[]) {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'gte', 'order']) builder[metodo] = vi.fn(() => builder);
  let intervalo: [number, number] = [0, LIMITE_DO_POSTGREST - 1];
  builder.range = vi.fn((de: number, ate: number) => {
    intervalo = [de, Math.min(ate, de + LIMITE_DO_POSTGREST - 1)];
    return builder;
  });
  builder.then = (ok: (v: unknown) => unknown, falha: (e: unknown) => unknown) =>
    Promise.resolve({ data: linhas.slice(intervalo[0], intervalo[1] + 1), error: null }).then(ok, falha);
  return builder;
}

const mortes = Array.from({ length: MORTES }, (_, i) => ({
  id: `m-${String(i).padStart(4, '0')}`,
  farm_id: 'f1',
  lot_id: 'L',
  quantity: 1,
  death_date: '2026-11-10',
  created_at: '2026-11-10T12:00:00Z',
}));

describe('listar_mortes com mais de 1000 linhas (D2.4.2)', () => {
  it('o dashboard lê as 1500 mortes, e não só as 1000 do corte do PostgREST', async () => {
    mockSupabase.from.mockImplementation(() => respostaComCorte([]));
    mockSupabase.rpc.mockImplementation(() => respostaComCorte(mortes));
    const { mortes: lidas } = await carregarMovimentosDoServidor('f1', '2026-01-01');
    expect(lidas).toHaveLength(MORTES);
    expect(lidas.reduce((soma, m) => soma + m.quantity, 0)).toBe(MORTES);
  });

  it('a lista de mortes traz as 1500', async () => {
    mockSupabase.rpc.mockImplementation(() => respostaComCorte(mortes));
    expect(await mortalityService.listDeaths('f1')).toHaveLength(MORTES);
  });

  it('um erro numa página falha alto, sem devolver parte', async () => {
    const falha = { message: 'caiu' };
    mockSupabase.rpc.mockImplementation(() => {
      const builder = respostaComCorte(mortes);
      builder.then = (ok: (v: unknown) => unknown, erro: (e: unknown) => unknown) =>
        Promise.resolve({ data: null, error: falha }).then(ok, erro);
      return builder;
    });
    await expect(mortalityService.listDeaths('f1')).rejects.toBe(falha);
  });
});
