/**
 * Issue #13: o Histórico corta o período pelo dia LOCAL (America/Sao_Paulo), não pelo dia UTC.
 * - consulta ao servidor com instantes de 00:00 local;
 * - totais (kg, sacos, pastos) só com entregas do período, no servidor e no banco local;
 * - período inicial = mês corrente no relógio local (às 22h30 do dia 30 ainda é dia 30).
 */
import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, vi } from 'vitest';
import { respeitarRange } from './helpers/rangeDoPostgrest';
import { renderHook, waitFor } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { useReports } from '@/features/reports/hooks/useReports';
import type { Profile } from '@/types';

const perfil: Profile = {
  id: 'admin-1', farm_id: 'f1', role: 'admin', full_name: 'Admin', created_at: '2026-01-01T00:00:00Z',
};

const A = { id: 'dA', lot_id: 'l1', amount_delivered_kg: 90, cocho_bags_added: 3, reservoir_bags_added: 0, delivery_date: '2026-11-01T01:30:00+00:00' }; // 31/10 22h30 local
const B = { id: 'dB', lot_id: 'l1', amount_delivered_kg: 60, cocho_bags_added: 2, reservoir_bags_added: 0, delivery_date: '2026-12-01T01:00:00+00:00' }; // 30/11 22h local
const C = { id: 'dC', lot_id: 'l1', amount_delivered_kg: 30, cocho_bags_added: 1, reservoir_bags_added: 0, delivery_date: '2026-11-10T15:00:00+00:00' };

const tzOriginal = process.env.TZ;
beforeAll(() => { process.env.TZ = 'America/Sao_Paulo'; });
afterAll(() => {
  if (tzOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = tzOriginal;
});

let filtros: { gte?: unknown; lt?: unknown };

function servidor(linhasDistribuicoes: unknown[]) {
  filtros = {};
  mockSupabase.from.mockImplementation((tabela: string) => {
    const dados: Record<string, unknown[]> = {
      distributions: linhasDistribuicoes,
      lots: [{ id: 'l1', farm_id: 'f1', pasture_id: 'p1', animal_count: 10 }],
      pastures: [{ id: 'p1', retiro_id: 'r1', name: 'P1', retiros: { id: 'r1', farm_id: 'f1' } }],
      retiros: [{ id: 'r1', farm_id: 'f1', name: 'R1' }],
      farms: [{ id: 'f1', bag_weight_kg: 30 }],
    };
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'lte', 'is', 'order', 'range', 'abortSignal', 'limit']) b[m] = () => b;
    b.gte = (col: string, v: unknown) => { if (tabela === 'distributions' && col === 'delivery_date') filtros.gte = v; return b; };
    b.lt = (col: string, v: unknown) => { if (tabela === 'distributions' && col === 'delivery_date') filtros.lt = v; return b; };
    b.then = (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve({ data: dados[tabela] ?? [], error: null }).then(ok, falha);
    return respeitarRange(b);
  });
}

beforeEach(() => {
  resetIdbStore();
  usarBancoLocalDeTeste();
  Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
  // 01/12 01:30 UTC = 30/11 22:30 em São Paulo: o dia UTC já virou, o local não.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T01:30:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Histórico: dia local, não dia UTC', () => {
  it('o período inicial é o mês corrente do relógio LOCAL (01/11 a 30/11 às 22h30 do dia 30)', async () => {
    servidor([]);
    const { result } = renderHook(() => useReports({ profile: perfil }));
    expect(result.current.startDate).toBe('2026-11-01');
    expect(result.current.endDate).toBe('2026-11-30');
  });

  it('consulta o servidor com 00:00 local de 01/11 até 00:00 local de 01/12 (exclusivo)', async () => {
    servidor([B, C]);
    const { result } = renderHook(() => useReports({ profile: perfil }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(filtros.gte).toBe('2026-11-01T03:00:00.000Z');
    expect(filtros.lt).toBe('2026-12-01T03:00:00.000Z');
  });

  it('inclui a entrega de 30/11 22h e exclui a de 31/10 22h30 nos registros e nos totais', async () => {
    // O servidor (mock) devolve as duas: o corte do cliente também tem de acertar o dia.
    servidor([A, B, C]);
    const { result } = renderHook(() => useReports({ profile: perfil }));
    await waitFor(() => expect(result.current.filteredRecords.length).toBe(2));
    expect(result.current.filteredRecords.map((r) => r.id).sort()).toEqual(['dB', 'dC']);
    expect(result.current.totalKg).toBe(90); // 60 + 30, sem os 90 da entrega A
    expect(result.current.totalBags).toBe(3);
  });
});

describe('Histórico offline (banco do aparelho): mesmo corte por dia local', () => {
  it('inclui a entrega de 30/11 22h e exclui a de 31/10 22h30', async () => {
    const id = (s: string) => `${FAZENDA_A}:${s}`;
    const pacote = criarPacoteFalso({
      farmId: FAZENDA_A,
      userId: ADMIN_A,
      geradoEm: '2026-11-30T20:00:00Z',
      conjuntos: {
        distribuicoes: [
          { id: id('dA'), lot_id: id('lote-1'), amount_delivered_kg: 90, cocho_bags_added: 3, delivery_date: A.delivery_date },
          { id: id('dB'), lot_id: id('lote-1'), amount_delivered_kg: 60, cocho_bags_added: 2, delivery_date: B.delivery_date },
        ],
      },
    });
    await gravarPacote(pacote, { farmId: FAZENDA_A, userId: ADMIN_A });
    Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
    mockSupabase.from.mockImplementation(() => { throw new Error('Failed to fetch'); });
    mockSupabase.rpc.mockImplementation(() => { throw new Error('Failed to fetch'); });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { result } = renderHook(() => useReports({ profile: { ...perfil, id: ADMIN_A, farm_id: FAZENDA_A } }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.distribuicoesDoAparelho).toBe(true);
    expect(result.current.filteredRecords.map((r) => r.id)).toEqual([id('dB')]);
    expect(result.current.totalKg).toBe(60);
  });
});
