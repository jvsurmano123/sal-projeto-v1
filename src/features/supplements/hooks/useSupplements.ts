import { useMemo } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useOfflineQueue } from '@/hooks/useOfflineQueue';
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
    /** Lista lida do banco do aparelho (servidor fora do ar ou offline). */
    dadosDoAparelho: origem === 'local',
    escopo,
  };
}
