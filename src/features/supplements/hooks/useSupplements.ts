import { useOfflineData } from '@/hooks/useOfflineData';
import { useSuplementosPendentes } from './useSuplementosPendentes';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lerTabela, ordenarPorNome } from '@/lib/bancoLocal';
import { semEscopo } from '@/lib/gestaoLocal';
import type { Supplement, Profile } from '@/types';

export function useSupplements(profile: Profile | null) {
  const farmId = profile?.farm_id ?? null;
  const escopo = useEscopo(profile);
  const {
    data,
    loading,
    error,
    isOffline,
    isStale,
    cacheAge,
    cacheVersion,
    refresh,
    origem,
  } = useOfflineData<Supplement>({
    key: `supplements_${farmId}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', farmId).order('name'),
    dependencies: [farmId, escopo],
    enabled: !!farmId,
    // Servidor fora do ar ou offline: suplementos do pacote de campo.
    local: {
      escopo,
      ler: async (e) =>
        ordenarPorNome((await lerTabela('supplements', e)).filter((s) => s.farm_id === farmId).map((s) => semEscopo(s) as Supplement)),
    },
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
    /** Lista lida do banco do aparelho (servidor fora do ar ou offline). */
    dadosDoAparelho: origem === 'local',
    escopo,
  };
}
