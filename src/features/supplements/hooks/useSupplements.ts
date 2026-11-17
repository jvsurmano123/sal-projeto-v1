import { useOfflineData } from '@/hooks/useOfflineData';
import { useSuplementosPendentes } from './useSuplementosPendentes';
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

  // Suplementos criados/excluídos offline (ainda na outbox) já aparecem na UI
  const merged = useSuplementosPendentes(data, profile?.farm_id ?? undefined);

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
