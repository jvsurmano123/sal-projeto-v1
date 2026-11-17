import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
// Antes de qualquer import do Dexie: IndexedDB em memória (fake-indexeddb)
import { criarPacoteFalso, usarBancoLocalDeTeste } from './helpers/bancoLocalDeTeste';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

import { toast } from 'sonner';
import type { Lot, Profile } from '@/types';
import {
  lotesDaRotaDeCampo,
  montarStatusEntregas,
  obterLocalizacao,
  calcularMetaDoLote,
  pesoDoSaco,
} from '@/features/field/lib/rotaCampo';
import { lerDadosDoCampo } from '@/features/field/services/dadosCampo';
import { gravarPacote } from '@/lib/bancoLocal';

// ─── Builder encadeável do supabase-js (select().eq().in()... → { data, error }) ───

type Resultado = { data: unknown; error: { message: string } | null };

interface Builder {
  chamadas: [string, unknown[]][];
  [metodo: string]: unknown;
}

function criarBuilder(resultado: Resultado) {
  const chamadas: [string, unknown[]][] = [];
  const b: Record<string, unknown> = { chamadas };
  for (const m of ['select', 'eq', 'in', 'is', 'order', 'gte', 'lte', 'filter', 'range']) {
    b[m] = vi.fn((...args: unknown[]) => {
      chamadas.push([m, args]);
      return b;
    });
  }
  b.single = vi.fn(() => Promise.resolve(resultado));
  b.then = (res: (v: Resultado) => unknown, rej?: (e: unknown) => unknown) =>
    Promise.resolve(resultado).then(res, rej);
  return b as unknown as Builder;
}

function lote(parcial: Partial<Lot>): Lot {
  return {
    id: 'l',
    farm_id: 'farm-1',
    name: 'Lote',
    pasture_id: 'p1',
    supplement_id: 's1',
    animal_count: 100,
    arquivado_em: null,
    ...parcial,
  };
}

// =============================================================================
// Regras puras
// =============================================================================

describe('lotesDaRotaDeCampo — só ativos, com pasto, um por pasto', () => {
  it('tira arquivado, sem pasto, de pasto desconhecido e duplicado (fica o mais recente)', () => {
    const lots = [
      lote({ id: 'ativo-p1-antigo', pasture_id: 'p1', created_at: '2026-01-01' }),
      lote({ id: 'ativo-p1-novo', pasture_id: 'p1', created_at: '2026-06-01' }),
      lote({ id: 'arquivado-p2', pasture_id: 'p2', arquivado_em: '2026-05-01' }),
      lote({ id: 'ativo-p2', pasture_id: 'p2' }),
      lote({ id: 'sem-pasto', pasture_id: null }),
      lote({ id: 'pasto-de-outro-retiro', pasture_id: 'p9' }),
    ];
    const ids = lotesDaRotaDeCampo(lots, [{ id: 'p1' }, { id: 'p2' }]).map((l) => l.id).sort();
    expect(ids).toEqual(['ativo-p1-novo', 'ativo-p2']);
  });
});

describe('meta do lote e peso do saco', () => {
  it('não chuta 30 kg quando a fazenda não carregou', () => {
    expect(pesoDoSaco(null)).toBeNull();
    expect(pesoDoSaco({ bag_weight_kg: 0 })).toBeNull();
    expect(pesoDoSaco({ bag_weight_kg: 25 })).toBe(25);
    const meta = calcularMetaDoLote(lote({}), [{ id: 's1', consumption_g_day: 100 }], null);
    expect(meta).toEqual({ bags: 0, kg: 70 });
    expect(calcularMetaDoLote(lote({}), [{ id: 's1', consumption_g_day: 100 }], 25).bags).toBe(3);
  });
});

describe('montarStatusEntregas — pendente de envio x enviado', () => {
  it('distingue fila local, servidor e falha; servidor ganha', () => {
    const dia = '2026-07-24';
    const noDia = new Date('2026-07-24T12:00:00').toISOString();
    const status = montarStatusEntregas({
      diaISO: dia,
      pendentes: [
        { lot_id: 'so-no-aparelho', delivery_date: noDia },
        { lot_id: 'no-aparelho-e-no-servidor', delivery_date: noDia },
        { lot_id: 'outro-dia', delivery_date: new Date('2026-07-20T12:00:00').toISOString() },
      ],
      falhas: [{ lot_id: 'recusado', delivery_date: noDia }],
      enviados: ['no-aparelho-e-no-servidor', 'de-outro-tratador'],
    });
    expect(status.get('so-no-aparelho')).toBe('pendente');
    expect(status.get('no-aparelho-e-no-servidor')).toBe('enviado');
    expect(status.get('de-outro-tratador')).toBe('enviado');
    expect(status.get('recusado')).toBe('falhou');
    expect(status.has('outro-dia')).toBe(false);
  });
});

describe('obterLocalizacao — GPS com timeout', () => {
  afterEach(() => vi.useRealTimers());

  it('resolve null se a permissão nunca responder', async () => {
    vi.useFakeTimers();
    const geo = { getCurrentPosition: vi.fn() } as unknown as Geolocation;
    const promessa = obterLocalizacao(5000, geo);
    vi.advanceTimersByTime(5001);
    await expect(promessa).resolves.toBeNull();
  });

  it('resolve a posição quando o GPS responde', async () => {
    const geo = {
      getCurrentPosition: (ok: PositionCallback) =>
        ok({ coords: { latitude: -15, longitude: -56 } } as GeolocationPosition),
    } as unknown as Geolocation;
    await expect(obterLocalizacao(5000, geo)).resolves.toEqual({ latitude: -15, longitude: -56 });
  });
});

// =============================================================================
// Rota do campo lida do banco local (filtro de lotes do capataz)
// =============================================================================

/** Pacote da fazenda farm-1: retiros r1 e r2, pastos p1/p2 (r1) e p3 (r2). */
function pacoteDoCampo(opcoes: {
  userId?: string;
  role?: Profile['role'];
  retiroIds?: string[];
  bagWeight?: number | null;
  lots?: Lot[];
} = {}) {
  return criarPacoteFalso({
    farmId: 'farm-1',
    userId: opcoes.userId ?? 'u1',
    role: opcoes.role ?? 'foreman',
    retiroIds: opcoes.retiroIds ?? ['r1'],
    conjuntos: {
      farms: [{ id: 'farm-1', name: 'F', owner_id: 'o', bag_weight_kg: opcoes.bagWeight === undefined ? 25 : opcoes.bagWeight, vehicle_capacity_kg: 0, created_at: '' }],
      retiros: [
        { id: 'r1', farm_id: 'farm-1', name: 'R1' },
        { id: 'r2', farm_id: 'farm-1', name: 'R2' },
      ],
      pastures: [
        { id: 'p1', retiro_id: 'r1', name: 'P1', geometry: null, capacity: 0 },
        { id: 'p2', retiro_id: 'r1', name: 'P2', geometry: null, capacity: 0 },
        { id: 'p3', retiro_id: 'r2', name: 'P3', geometry: null, capacity: 0 },
      ],
      supplements: [{ id: 's1', farm_id: 'farm-1', name: 'Sal', consumption_g_day: 100 }],
      lots: (opcoes.lots ?? [
        lote({ id: 'l1', pasture_id: 'p1' }),
        lote({ id: 'l2', pasture_id: 'p2' }),
        lote({ id: 'l3-outro-retiro', pasture_id: 'p3' }),
        lote({ id: 'l4-arquivado', pasture_id: 'p2', arquivado_em: '2026-05-01' }),
      ]) as unknown as Record<string, unknown>[],
    },
  });
}

describe('lerDadosDoCampo — capataz (banco local)', () => {
  beforeEach(() => {
    resetIdbStore();
    usarBancoLocalDeTeste();
  });

  const capataz = { id: 'u1', role: 'foreman' as const, farm_id: 'farm-1', retiro_ids: ['r1'] };

  it('só retiros, pastos e lotes ATIVOS dos retiros dele, sem ir ao servidor', async () => {
    await gravarPacote(pacoteDoCampo(), { farmId: 'farm-1', userId: 'u1' });
    const dados = await lerDadosDoCampo('farm-1', capataz);

    expect(dados.retiros.map((r) => r.id)).toEqual(['r1']);
    expect(dados.pastures.map((p) => p.id)).toEqual(['p1', 'p2']);
    // Lote de pasto de outro retiro e lote arquivado ficam de fora
    expect(dados.lots.map((l) => l.id).sort()).toEqual(['l1', 'l2']);
    expect(dados.farm).toMatchObject({ bag_weight_kg: 25 });
    expect(dados.lots[0]).not.toHaveProperty('escopo');
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it('rota isolada por fazenda + usuário: outro usuário do aparelho não vê a rota', async () => {
    await gravarPacote(pacoteDoCampo(), { farmId: 'farm-1', userId: 'u1' });
    const outro = await lerDadosDoCampo('farm-1', { ...capataz, id: 'u2' });
    expect(outro).toEqual({ farm: null, retiros: [], pastures: [], supplements: [], lots: [] });
  });

  it('pacote inválido não apaga a rota já gravada', async () => {
    await gravarPacote(pacoteDoCampo(), { farmId: 'farm-1', userId: 'u1' });
    const quebrado = { ...pacoteDoCampo(), lots: null };
    await expect(gravarPacote(quebrado, { farmId: 'farm-1', userId: 'u1' })).rejects.toThrow(/inválido/);
    const dados = await lerDadosDoCampo('farm-1', capataz);
    expect(dados.lots.map((l) => l.id).sort()).toEqual(['l1', 'l2']);
  });

  it('sem os pastos do retiro no aparelho, nenhum lote aparece (nunca a fazenda inteira)', async () => {
    const pacote = pacoteDoCampo();
    pacote.pastures = (pacote.pastures as Record<string, unknown>[]).filter((p) => p.retiro_id !== 'r1');
    await gravarPacote(pacote, { farmId: 'farm-1', userId: 'u1' });
    const dados = await lerDadosDoCampo('farm-1', capataz);
    expect(dados.pastures).toEqual([]);
    expect(dados.lots).toEqual([]);
  });
});

// =============================================================================
// Hook: ordem resetForm → meta, e bloqueio sem peso do saco
// =============================================================================

import { useFieldMode, AVISO_SEM_PESO_SACO } from '@/features/field/hooks/useFieldMode';
import { distributionSync } from '@/services/DistributionSync';

describe('useFieldMode', () => {
  const perfil: Profile = {
    id: 'u1',
    farm_id: 'farm-1',
    role: 'supplementer',
    full_name: 'Tratador',
    created_at: '2026-01-01',
  };
  const lote1 = lote({ id: 'l1', pasture_id: 'p1' });

  async function gravarRota(bagWeight: number | null) {
    await gravarPacote(
      pacoteDoCampo({ role: 'supplementer', retiroIds: [], bagWeight, lots: [lote1] }),
      { farmId: 'farm-1', userId: 'u1' },
    );
  }

  beforeEach(() => {
    resetIdbStore();
    usarBancoLocalDeTeste();
    mockSupabase.from.mockImplementation(() => criarBuilder({ data: [], error: null }));
  });

  it('ao escolher o lote, a meta de sacos é sugerida DEPOIS de limpar o formulário', async () => {
    await gravarRota(25);

    const { result } = renderHook(() => useFieldMode(perfil));
    await waitFor(() => expect(result.current.state.pesoSaco).toBe(25));

    act(() => result.current.actions.setCochoBagsAdded(9));
    act(() => result.current.actions.handleSelectLot(lote1));

    // 100 cab × 100 g × 7 dias = 70 kg → 3 sacos de 25 kg (antes ficava 0)
    expect(result.current.state.cochoBagsAdded).toBe(3);
    expect(result.current.state.selectedLot?.id).toBe('l1');
  });

  it('bloqueia o salvamento enquanto o peso do saco não carregou', async () => {
    await gravarRota(null);

    const { result } = renderHook(() => useFieldMode(perfil));
    await waitFor(() => expect(result.current.state.lots).toHaveLength(1));

    act(() => {
      result.current.actions.handleSelectRetiro({ id: 'r1', farm_id: 'farm-1', name: 'R1' });
      result.current.actions.handleStartRoute();
    });
    act(() => result.current.actions.handleSelectLot(lote1));
    act(() => {
      result.current.actions.setCochoQuality('good');
      result.current.actions.setCochoBagsAdded(2);
    });
    await act(async () => {
      await result.current.actions.handleSaveFulfillment();
    });

    expect(toast.error).toHaveBeenCalledWith(AVISO_SEM_PESO_SACO);
    expect(await distributionSync.getPendingCount()).toBe(0);
    expect(result.current.state.isSaving).toBe(false);
  });

  it('offline, as entregas do dia vêm das distribuições do pacote (sem consultar o servidor)', async () => {
    const hoje = new Date();
    const pacote = pacoteDoCampo({ role: 'supplementer', retiroIds: [], lots: [lote1] });
    pacote.distribuicoes = [
      { id: 'd1', lot_id: 'l1', amount_delivered_kg: 50, delivery_date: hoje.toISOString(), delivered_by: 'outro' },
    ];
    await gravarPacote(pacote, { farmId: 'farm-1', userId: 'u1' });
    Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
    try {
      const { result } = renderHook(() => useFieldMode(perfil));
      await waitFor(() => expect(result.current.state.statusEntregas.get('l1')).toBe('enviado'));
      expect(mockSupabase.from).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
    }
  });
});
