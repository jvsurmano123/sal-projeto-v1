import { useMemo } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useOfflineQueue } from '@/hooks/useOfflineQueue';
import { useVisaoOtimistaLotes } from './useVisaoOtimistaLotes';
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

  // ─── Suplementos pendentes da fila antiga (localStorage) ───
  // Suplementos criados offline aparecem imediatamente na UI.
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

  // ─── Lotes com o que ainda está na outbox (visão otimista) ───
  // Lotes criados/editados/excluídos offline, mortes e nascimentos ainda não
  // enviados: a lista e as validações de formulário já enxergam o resultado.
  const lotesOtimistas = useVisaoOtimistaLotes(lots);

  const mergedLots = useMemo(() => {
    const pastureById = new Map(pastures.map((pa) => [pa.id, pa]));
    const supplementById = new Map(mergedSupplements.map((sup) => [sup.id, sup]));
    // Lote criado/alterado offline não traz os joins: refaz pelo id
    return lotesOtimistas.map((lote) => {
      const pasture = lote.pasture_id ? pastureById.get(lote.pasture_id) : undefined;
      const supplement = lote.supplement_id ? supplementById.get(lote.supplement_id) : undefined;
      const joins = lote as Lot & { pastures?: unknown; supplements?: unknown };
      return {
        ...lote,
        pastures: pasture ?? joins.pastures ?? null,
        supplements: supplement ?? joins.supplements ?? null,
      } as Lot;
    });
  }, [lotesOtimistas, pastures, mergedSupplements]);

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
