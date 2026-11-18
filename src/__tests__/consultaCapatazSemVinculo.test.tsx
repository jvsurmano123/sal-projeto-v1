/**
 * #49 (proposta 3): as consultas ONLINE de relatórios e dashboard também falham
 * fechado — capataz com `retiro_ids: []` filtra por lista vazia, nunca pela fazenda inteira.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { retiroIdsParaConsulta } from '@/lib/gestaoLocal';
import type { Profile } from '@/types';

const capturados: Array<{ tableName: string; filter?: (q: unknown) => unknown }> = [];
vi.mock('@/hooks/useOfflineData', () => ({
  useOfflineData: (opcoes: { tableName: string; filter?: (q: unknown) => unknown }) => {
    capturados.push(opcoes);
    return { data: [], loading: false, origem: 'servidor', error: null, refetch: async () => {} };
  },
}));
vi.mock('@/hooks/useBancoLocal', () => ({ useEscopo: () => null, useMetaPacote: () => ({ meta: undefined, carregando: false }) }));
vi.mock('@/hooks/usePullToRefresh', () => ({ usePullToRefresh: () => ({}) }));

import { useReports } from '@/features/reports/hooks/useReports';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';

/** Consulta falsa: encadeia qualquer método e registra os `.in(coluna, valores)`. */
function consultaFalsa() {
  const ins: Array<[string, unknown]> = [];
  const q: Record<string, unknown> = new Proxy({}, {
    get: (_a, prop) => {
      if (prop === 'in') return (col: string, v: unknown) => { ins.push([col, v]); return q; };
      return () => q;
    },
  });
  return { q, ins };
}

const perfil = (role: Profile['role'], retiro_ids?: string[]): Profile =>
  ({ id: 'u', farm_id: 'f', role, full_name: 'U', created_at: '2026-11-10T00:00:00Z', retiro_ids }) as Profile;

function filtrosDeRetiroPastos() {
  return capturados
    .filter((c) => (c.tableName === 'retiros' || c.tableName === 'pastures') && c.filter)
    .map((c) => {
      const { q, ins } = consultaFalsa();
      c.filter!(q);
      return { tabela: c.tableName, ins };
    });
}

beforeEach(() => { capturados.length = 0; });

describe('retiroIdsParaConsulta', () => {
  it('capataz sem vínculo → [] ; com vínculo → os ids ; admin → null', () => {
    expect(retiroIdsParaConsulta(perfil('foreman', []))).toEqual([]);
    expect(retiroIdsParaConsulta(perfil('foreman', undefined))).toEqual([]);
    expect(retiroIdsParaConsulta(perfil('foreman', ['r1', 'r2']))).toEqual(['r1', 'r2']);
    expect(retiroIdsParaConsulta(perfil('admin'))).toBeNull();
  });
});

describe.each([
  ['useReports', (p: Profile) => renderHook(() => useReports({ profile: p }))],
  ['useDashboard', (p: Profile) => renderHook(() => useDashboard(p))],
] as const)('%s: consultas de retiros e pastos', (_nome, montar) => {
  it('capataz sem vínculo filtra por lista vazia (nunca a fazenda inteira)', () => {
    montar(perfil('foreman', []));
    const filtros = filtrosDeRetiroPastos();
    expect(filtros.length).toBeGreaterThanOrEqual(2);
    for (const f of filtros) expect(f.ins).toEqual([[f.tabela === 'retiros' ? 'id' : 'retiro_id', []]]);
  });

  it('capataz com vínculo filtra pelos seus retiros', () => {
    montar(perfil('foreman', ['r1']));
    for (const f of filtrosDeRetiroPastos()) expect(f.ins).toEqual([[f.tabela === 'retiros' ? 'id' : 'retiro_id', ['r1']]]);
  });

  it('admin não é filtrado por retiro', () => {
    montar(perfil('admin'));
    for (const f of filtrosDeRetiroPastos()) expect(f.ins).toEqual([]);
  });
});
