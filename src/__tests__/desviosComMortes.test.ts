/**
 * Issue #14: PDF de desvios e aba DESVIOS do Excel usam `desviosPorLote`, que reconstrói
 * o rebanho com mortes e nascimentos (a mesma reconstrução do Dashboard).
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { respeitarRange } from './helpers/rangeDoPostgrest';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { renderHook, waitFor } from '@testing-library/react';
import { mockSupabase } from './setup';
import { useMonthlyConsumption } from '@/features/dashboard/hooks/useMonthlyConsumption';
import { desviosPorLote } from '@/features/reports/utils/desvios';
import { resumoConsumo } from '@/features/dashboard/utils/calculosDashboard';
import { carregarMovimentosDoAparelho } from '@/features/dashboard/hooks/movimentosDoRebanho';
import { gravarPacote, escopoDe } from '@/lib/bancoLocal';
import type { Lot, Pasture, Profile, Retiro, Supplement } from '@/types';

const tzOriginal = process.env.TZ;
beforeAll(() => { process.env.TZ = 'America/Sao_Paulo'; });
afterAll(() => {
  if (tzOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = tzOriginal;
});

const lot = { id: 'L', name: 'Lote A', animal_count: 90, pasture_id: 'p1', supplement_id: 's1', created_at: '2026-01-01T12:00:00Z' } as Lot;
const supp = { id: 's1', consumption_g_day: 300 } as Supplement;
const pasto = { id: 'p1', retiro_id: 'r1', name: 'Pasto 1' } as Pasture;
const retiro = { id: 'r1', name: 'Retiro 1' } as Retiro;
const entrega = { lot_id: 'L', amount_delivered_kg: 486, delivery_date: '2026-11-05T13:00:00+00:00' };

const base = { lots: [lot], supplements: [supp], pastures: [pasto], retiros: [retiro], records: [entrega], inicio: '2026-11-01', fim: '2026-11-18' };

describe('desviosPorLote', () => {
  it('com a morte: 1.720 animal-dias, 283 g/cab/dia realizados, desvio de -5,7% (e não +0% de uma sobra falsa)', () => {
    const [l] = desviosPorLote({ ...base, fontes: { mortes: [{ lot_id: 'L', quantity: 10, death_date: '2026-11-10' }] } });
    expect(l.diasAnimal).toBe(1720);
    expect(Math.round(l.realizadoG)).toBe(283);
    expect(l.esperadoG).toBe(300);
    expect(l.esperadoKg).toBeCloseTo(516);
    expect(l.desvio).toBeCloseTo(283.02 / 300 - 1, 2);
  });

  it('sem a morte (o cálculo antigo) o realizado ficaria em 300 g e o desvio em 0%', () => {
    const [l] = desviosPorLote({ ...base, fontes: {} });
    expect(l.diasAnimal).toBe(1620);
    expect(Math.round(l.realizadoG)).toBe(300);
  });

  it('é o mesmo número do card do Dashboard (mesma reconstrução)', () => {
    const fontes = { mortes: [{ lot_id: 'L', quantity: 10, death_date: '2026-11-10' }] };
    const [l] = desviosPorLote({ ...base, fontes });
    const card = resumoConsumo(
      { lots: [lot], supplements: [supp], transfers: [], distributions: [{ id: 'd', ...entrega }], ...fontes },
      new Date(2026, 10, 1), new Date(2026, 10, 18, 23, 59, 59), new Date(2026, 10, 18, 12),
    );
    expect(l.diasAnimal).toBe(card.diasAnimal);
    expect(Math.round(l.realizadoG)).toBe(card.realizadoG);
  });

  it('entrega do último dia à noite (dia local) entra no período', () => {
    const [l] = desviosPorLote({
      ...base, fontes: {},
      records: [{ lot_id: 'L', amount_delivered_kg: 10, delivery_date: '2026-11-19T01:00:00+00:00' }], // 18/11 22h local
    });
    expect(l.entregueKg).toBe(10);
  });
});

describe('modo offline: mortes e nascimentos do pacote de campo', () => {
  beforeEach(() => { usarBancoLocalDeTeste(); });

  it('o aparelho devolve as mesmas mortes e nascimentos que entram no cálculo', async () => {
    const pacote = criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A, geradoEm: '2026-11-18T15:00:00Z' });
    await gravarPacote(pacote, { farmId: FAZENDA_A, userId: ADMIN_A });
    const escopo = escopoDe(FAZENDA_A, ADMIN_A);
    const { mortes, nascimentos } = await carregarMovimentosDoAparelho(escopo, FAZENDA_A);
    expect(mortes).toEqual([{ lot_id: `${FAZENDA_A}:lote-1`, quantity: 1, death_date: '2026-11-18' }]);
    expect(nascimentos).toEqual([{ lot_id: `${FAZENDA_A}:lote-1`, quantity: 2, birth_date: '2026-11-18' }]);
  });
});

describe('Dashboard online: card de consumo lê as mortes do servidor (listar_mortes)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 18, 12, 0));
    Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  function consulta(data: unknown[]) {
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'order', 'range']) b[m] = () => b;
    b.then = (ok: (v: unknown) => unknown, falha: (e: unknown) => unknown) => Promise.resolve({ data, error: null }).then(ok, falha);
    return respeitarRange(b);
  }

  it('100 cabeças, 10 mortes em 10/11, 486 kg de 01 a 18/11 = 283 g/cab/dia (e não 300)', async () => {
    const dados: Record<string, unknown[]> = {
      lots: [{ id: 'L', animal_count: 90, pasture_id: 'p1', supplement_id: 's1', created_at: '2026-01-01T00:00:00' }],
      supplements: [{ id: 's1', consumption_g_day: 300 }],
      distributions: [{ id: 'd', lot_id: 'L', amount_delivered_kg: 486, delivery_date: '2026-11-05T13:00:00Z' }],
    };
    mockSupabase.from.mockImplementation((t: string) => consulta(dados[t] ?? []));
    mockSupabase.rpc.mockImplementation((nome: string) =>
      consulta(nome === 'listar_mortes' ? [{ id: 'm', lot_id: 'L', quantity: 10, death_date: '2026-11-10' }] : []),
    );
    const { result } = renderHook(() => useMonthlyConsumption({ farm_id: 'f1' } as Profile));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.totalAnimalDays).toBe(1720);
    expect(result.current.actualGramsPerHeadDay).toBe(283);
    expect(mockSupabase.rpc).toHaveBeenCalledWith('listar_mortes', { p_farm_id: 'f1' });
  });
});
