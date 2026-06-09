import { useOfflineData } from '@/hooks/useOfflineData';
import type { Profile } from '@/types';

export function useTeam(profile: Profile | null) {
  const teamQuery = useOfflineData<Profile>({
    key: profile?.farm_id ? `team_${profile.farm_id}` : 'team_loading',
    tableName: 'profiles',
    select: '*, retiro_capatazes(retiro_id, retiros(name))',
    filter: (q) => profile?.farm_id 
      ? q.eq('farm_id', profile.farm_id) 
      : q.is('id', null),
    dependencies: [profile?.farm_id]
  });

  const retirosQuery = useOfflineData<any>({
    key: profile?.farm_id ? `retiros_${profile.farm_id}` : 'retiros_loading',
    tableName: 'retiros',
    filter: (q) => profile?.farm_id 
      ? q.eq('farm_id', profile.farm_id).order('name') 
      : q.is('id', null),
    dependencies: [profile?.farm_id]
  });

  return {
    team: teamQuery.data,
    teamLoading: teamQuery.loading,
    teamError: teamQuery.error,
    isOffline: teamQuery.isOffline,
    isStale: teamQuery.isStale,
    refreshTeam: teamQuery.refresh,
    retiros: retirosQuery.data,
  };
}
