import { useOfflineData } from '@/hooks/useOfflineData';
import type { Supplement, Profile } from '@/types';

export function useSupplements(profile: Profile | null) {
  return useOfflineData<Supplement>({
    key: `supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id]
  });
}
