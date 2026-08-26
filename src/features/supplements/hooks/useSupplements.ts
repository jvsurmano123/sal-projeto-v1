import { useMemo } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useOfflineQueue } from '@/hooks/useOfflineQueue';
import type { Supplement, Profile } from '@/types';

export function useSupplements(profile: Profile | null) {
  const {
    data,
    loading,
    error,
    isOffline,
    isStale,
    cacheAge,
    cacheVersion,
    refresh,
  } = useOfflineData<Supplement>({
    key: `supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id],
  });

  // Merge de suplementos criados/excluídos offline para refletir imediatamente na UI
  const pendingOps = useOfflineQueue('supplement', profile?.farm_id ?? undefined);

  const merged = useMemo(() => {
    const upserts = pendingOps
      .filter((op) => op.action === 'upsert')
      .map((op) => op.payload as unknown as Supplement);
    const deleteIds = new Set(
      pendingOps
        .filter((op) => op.action === 'delete')
        .map((op) => op.payload.id as string),
    );
    const upsertIds = new Set(upserts.map((u) => u.id));
    const base = (data || []).filter((s) => !deleteIds.has(s.id) && !upsertIds.has(s.id));
    return [...base, ...upserts];
  }, [data, pendingOps]);

  return {
    data: merged,
    loading,
    error,
    isOffline,
    isStale,
    cacheAge,
    cacheVersion,
    refresh,
  };
}
