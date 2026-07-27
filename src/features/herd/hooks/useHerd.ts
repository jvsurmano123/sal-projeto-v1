import { useOfflineData } from '@/hooks/useOfflineData';
import type { Lot, Pasture, Supplement, Profile, Retiro, Breed } from '@/types';

export function useHerd(profile: Profile | null) {
  // Chave de contexto para particionamento de cache offline
  const contextKey = profile?.role === 'foreman'
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
    : (profile?.role || 'guest');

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

  const loading = lotsLoading || pasturesLoading || supplementsLoading || breedsLoading || (profile?.role === 'admin' && retirosLoading);

  return {
    lots,
    pastures,
    supplements,
    retiros,
    breeds,
    loading,
    refreshLots,
  };
}
