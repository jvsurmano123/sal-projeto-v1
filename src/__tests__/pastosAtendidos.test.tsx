/**
 * Issue #19: "Pastos atendidos" contava lotes (lot_id), não pastos. Um pasto que teve
 * lote arquivado + lote novo aparecia duas vezes. Regra única: número de pastos
 * DISTINTOS com entrega no período; entrega de lote sem pasto (pasto excluído) não conta.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { respeitarRange } from './helpers/rangeDoPostgrest';
import { renderHook, waitFor, render, screen } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste } from './helpers/bancoLocalDeTeste';
import { pastosAtendidos } from '@/features/reports/utils/pastos';
import { useReports } from '@/features/reports/hooks/useReports';
import { StatCards } from '@/features/reports/components/StatCards';
import type { Profile } from '@/types';

const lote = (id: string, pasture_id: string | null) => ({ id, pasture_id });
const entrega = (lot_id: string, pasture_id: string | null) => ({
  lot_id,
  pastureInfo: pasture_id ? { id: pasture_id } : undefined,
  lotInfo: lote(lot_id, pasture_id),
});

describe('pastosAtendidos', () => {
  it('3 lotes em 2 pastos (lote arquivado + lote novo no mesmo pasto) = 2 pastos', () => {
    const registros = [entrega('A', 'p1'), entrega('B', 'p1'), entrega('C', 'p2'), entrega('A', 'p1')];
    expect(pastosAtendidos(registros)).toBe(2);
  });

  it('vários registros do mesmo pasto contam uma vez', () => {
    expect(pastosAtendidos([entrega('A', 'p1'), entrega('A', 'p1'), entrega('A', 'p1')])).toBe(1);
  });

  it('entrega de lote sem pasto (pasto excluído) não conta, e não vira um pasto inventado', () => {
    expect(pastosAtendidos([entrega('A', 'p1'), entrega('X', null), entrega('Y', null)])).toBe(1);
    expect(pastosAtendidos([entrega('X', null)])).toBe(0);
  });

  it('sem registros = 0', () => {
    expect(pastosAtendidos([])).toBe(0);
  });

  it('usa o pasto do lote quando o registro não trouxe o pasto enriquecido', () => {
    expect(pastosAtendidos([{ lot_id: 'A', lotInfo: lote('A', 'p1') }, { lot_id: 'B', lotInfo: lote('B', 'p1') }])).toBe(1);
  });
});

describe('KPI na tela', () => {
  it('mostra o número de pastos, com a legenda certa', () => {
    render(<StatCards totalBags={10} totalKg={300} pastosAtendidos={2} recordsCount={3} />);
    expect(screen.getByText('Pastos Atendidos').closest('div')?.parentElement?.textContent).toContain('2');
    expect(screen.queryByText('Unidades produtivas visitadas')).toBeNull();
  });
});

const perfil: Profile = { id: 'admin-1', farm_id: 'f1', role: 'admin', full_name: 'Admin', created_at: '2026-01-01T00:00:00Z' };

function servidor() {
  const hoje = new Date().toISOString();
  const dist = (id: string, lot_id: string) => ({ id, lot_id, amount_delivered_kg: 30, cocho_bags_added: 1, reservoir_bags_added: 0, delivery_date: hoje });
  mockSupabase.from.mockImplementation((tabela: string) => {
    const dados: Record<string, unknown[]> = {
      distributions: [dist('d1', 'A'), dist('d2', 'B'), dist('d3', 'C')],
      lots: [
        { id: 'A', farm_id: 'f1', pasture_id: 'p1', animal_count: 0, arquivado_em: '2026-03-01T00:00:00Z' },
        { id: 'B', farm_id: 'f1', pasture_id: 'p1', animal_count: 10 },
        { id: 'C', farm_id: 'f1', pasture_id: 'p2', animal_count: 10 },
      ],
      pastures: [
        { id: 'p1', retiro_id: 'r1', name: 'P1', retiros: { id: 'r1', farm_id: 'f1' } },
        { id: 'p2', retiro_id: 'r1', name: 'P2', retiros: { id: 'r1', farm_id: 'f1' } },
      ],
      retiros: [{ id: 'r1', farm_id: 'f1', name: 'R1' }],
      farms: [{ id: 'f1', bag_weight_kg: 30 }],
    };
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'is', 'order', 'range', 'abortSignal', 'limit']) b[m] = () => b;
    b.then = (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve({ data: dados[tabela] ?? [], error: null }).then(ok, falha);
    return respeitarRange(b);
  });
}

describe('useReports: KPI de pastos atendidos', () => {
  beforeEach(() => {
    resetIdbStore();
    usarBancoLocalDeTeste();
    Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
    servidor();
  });
  afterEach(() => vi.restoreAllMocks());

  it('3 lotes (1 arquivado) em 2 pastos com entrega = 2 pastos atendidos', async () => {
    const { result } = renderHook(() => useReports({ profile: perfil }));
    await waitFor(() => expect(result.current.filteredRecords.length).toBe(3));
    expect(result.current.pastosAtendidos).toBe(2);
  });

  it('filtrando um retiro, a lista de pastos atendidos tem o mesmo número do KPI', async () => {
    const { result } = renderHook(() => useReports({ profile: perfil }));
    await waitFor(() => expect(result.current.filteredRecords.length).toBe(3));
    result.current.setSelectedRetiroId('r1');
    await waitFor(() => expect(result.current.pastureStatus?.withLaunches.length).toBe(2));
    expect(result.current.pastureStatus!.withLaunches.length).toBe(result.current.pastosAtendidos);
  });
});
