import { useMemo } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useOfflineQueue } from '@/hooks/useOfflineQueue';
import { getHerdContextKey } from '@/lib/offlineContext';
import { lotesAtivos, lotesArquivados } from '@/entities/lots/arquivamento';
import type { Lot, Pasture, Supplement, Profile, Retiro, Breed } from '@/types';

export function useHerd(profile: Profile | null) {
  // Chave de contexto para particionamento de cache offline
  const contextKey = getHerdContextKey(profile);

  const {
    data: lots,
    loading: lotsLoading,
    refresh: refreshLots,
  } = useOfflineData<Lot>({
    key: `lots_${profile?.farm_id}_${contextKey}`,
    tableName: 'lots',
    select: '*, pastures(name, retiro_id), supplements(name, consumption_g_day)',
    filter: (q) => {
      return q.eq('farm_id', profile?.farm_id).order('name');
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const {
    data: retiros,
    loading: retirosLoading,
  } = useOfflineData<Retiro>({
    key: `retiros_${profile?.farm_id}`,
    tableName: 'retiros',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id && profile?.role === 'admin',
  });

  const {
    data: pastures,
    loading: pasturesLoading,
  } = useOfflineData<Pasture>({
    key: `pastures_${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q.select('*, retiros!inner(*)').eq('retiros.farm_id', profile?.farm_id).order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const {
    data: supplements,
    loading: supplementsLoading,
  } = useOfflineData<Supplement>({
    key: `supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id,
  });

  const {
    data: breeds,
    loading: breedsLoading,
  } = useOfflineData<Breed>({
    key: `breeds_${profile?.farm_id}`,
    tableName: 'breeds',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id,
  });

  // ─── Merge de operações offline pendentes (localStorage) ───
  // Suplementos/lotes criados offline aparecem imediatamente na UI.
  const pendingLotOps = useOfflineQueue('lot', profile?.farm_id ?? undefined);
  const pendingSuppOps = useOfflineQueue('supplement', profile?.farm_id ?? undefined);

  const mergedSupplements = useMemo(() => {
    const upserts = pendingSuppOps
      .filter((op) => op.action === 'upsert')
      .map((op) => op.payload as unknown as Supplement);
    const deleteIds = new Set(
      pendingSuppOps
        .filter((op) => op.action === 'delete')
        .map((op) => op.payload.id as string),
    );
    const upsertIds = new Set(upserts.map((u) => u.id));
    const base = supplements.filter((s) => !deleteIds.has(s.id) && !upsertIds.has(s.id));
    return [...base, ...upserts];
  }, [supplements, pendingSuppOps]);

  const mergedLots = useMemo(() => {
    const pastureById = new Map(pastures.map((pa) => [pa.id, pa]));
    const supplementById = new Map(mergedSupplements.map((sup) => [sup.id, sup]));
    const baseById = new Map(lots.map((l) => [l.id, l]));

    const comJoins = (lote: Lot): Lot => {
      const pasture = lote.pasture_id ? pastureById.get(lote.pasture_id) : undefined;
      const supplement = lote.supplement_id ? supplementById.get(lote.supplement_id) : undefined;
      return { ...lote, pastures: pasture ?? null, supplements: supplement ?? null } as Lot;
    };

    const pendentes = new Map<string, Lot>();
    for (const op of pendingLotOps) {
      if (op.action !== 'upsert') continue;
      const p = op.payload;
      const id = p.id as string;
      const campos: Record<string, unknown> = { ...p };
      delete campos._modo;
      // Update offline traz só os campos alterados: aplica sobre o lote atual
      // (a quantidade continua a do servidor; ela só muda por RPC).
      const atual = pendentes.get(id) ?? baseById.get(id);
      if (p._modo === 'update') {
        if (!atual) continue;
        pendentes.set(id, comJoins({ ...atual, ...campos, animal_count: atual.animal_count } as Lot));
      } else {
        pendentes.set(id, comJoins({
          ...(campos as unknown as Lot),
          pasture_id: (p.pasture_id as string | null) ?? null,
          supplement_id: (p.supplement_id as string | null) ?? null,
          animal_count: Number(p.animal_count) || 0,
        }));
      }
    }

    const deleteIds = new Set(
      pendingLotOps
        .filter((op) => op.action === 'delete')
        .map((op) => op.payload.id as string),
    );
    const base = lots.filter((l) => !deleteIds.has(l.id) && !pendentes.has(l.id));
    return [...base, ...pendentes.values()];
  }, [lots, pastures, mergedSupplements, pendingLotOps]);

  // Lotes arquivados ficam fora das listas operacionais, mas a tela de rebanho
  // mostra uma aba própria com eles (e o admin pode desarquivar).
  const activeLots = useMemo(() => lotesAtivos(mergedLots), [mergedLots]);
  const archivedLots = useMemo(() => lotesArquivados(lots), [lots]);

  const loading = lotsLoading || pasturesLoading || supplementsLoading || breedsLoading || (profile?.role === 'admin' && retirosLoading);

  return {
    lots: activeLots,
    archivedLots,
    pastures,
    supplements: mergedSupplements,
    retiros,
    breeds,
    loading,
    refreshLots,
  };
}
