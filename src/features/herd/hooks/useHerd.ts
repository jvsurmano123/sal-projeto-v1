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
    const upserts = pendingLotOps
      .filter((op) => op.action === 'upsert')
      .map((op) => {
        const p = op.payload;
        const pastureId = p.pasture_id as string | null;
        const supplementId = p.supplement_id as string | null;
        return {
          id: p.id as string,
          farm_id: p.farm_id as string,
          name: p.name as string,
          animal_count: p.animal_count as number,
          pasture_id: pastureId ?? null,
          supplement_id: supplementId ?? null,
          animal_category: p.animal_category as string | undefined,
          animal_sex: p.animal_sex as Lot['animal_sex'],
          average_weight_kg: p.average_weight_kg as number | undefined,
          breed_ids: p.breed_ids as string[] | undefined,
          pastures: pastureId ? pastures.find((pa) => pa.id === pastureId) ?? null : null,
          supplements: supplementId ? mergedSupplements.find((s) => s.id === supplementId) ?? null : null,
        } as Lot;
      });
    const deleteIds = new Set(
      pendingLotOps
        .filter((op) => op.action === 'delete')
        .map((op) => op.payload.id as string),
    );
    const upsertIds = new Set(upserts.map((u) => u.id));
    const base = lots.filter((l) => !deleteIds.has(l.id) && !upsertIds.has(l.id));
    return [...base, ...upserts];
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
