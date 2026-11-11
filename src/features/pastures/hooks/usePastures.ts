import { useMemo, useState } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { lotesAtivos } from '@/entities/lots/arquivamento';
import type { Lot, Pasture, Profile, Reservoir, Retiro, Supplement } from '@/types';

interface UsePasturesProps {
  profile: Profile | null;
}

export function usePastures({ profile }: UsePasturesProps) {
  const [selectedRetiro, setSelectedRetiro] = useState<string>('');
  const [pastureListSearch, setPastureListSearch] = useState('');

  // Chave de contexto para particionamento de cache offline
  const contextKey =
    profile?.role === 'foreman'
      ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
      : profile?.role || 'guest';

  const {
    data: retiros,
    loading: retirosLoading,
    refresh: refreshRetiros,
  } = useOfflineData<Retiro>({
    key: `retiros_${profile?.farm_id}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id).order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const {
    data: pastures,
    loading: pasturesLoading,
    refresh: refreshPastures,
  } = useOfflineData<Pasture>({
    key: `pastures_${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q
        .select('*, retiros!inner(*)')
        .eq('retiros.farm_id', profile?.farm_id)
        .order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const {
    data: lotsRaw,
    loading: lotsLoading,
    refresh: refreshLots,
  } = useOfflineData<Lot>({
    key: `lots_${profile?.farm_id}_${contextKey}`,
    tableName: 'lots',
    filter: (q) => {
      const query = q.eq('farm_id', profile?.farm_id).order('name');
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  // Pasto mostra e reatribui só lotes ativos: um lote arquivado nunca pode
  // ser "o lote do pasto" (nem perder o pasto ao editar outro lote).
  const lots = useMemo(() => lotesAtivos(lotsRaw), [lotsRaw]);

  const {
    data: supplements,
    loading: supplementsLoading,
    refresh: refreshSupplements,
  } = useOfflineData<Supplement>({
    key: `supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id,
  });

  const {
    data: reservoirs,
    loading: reservoirsLoading,
    refresh: refreshReservoirs,
  } = useOfflineData<Reservoir>({
    key: `reservoirs_${profile?.farm_id}_${contextKey}`,
    tableName: 'reservoirs',
    select: 'id, pasture_id, name, capacity_kg',
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const loading =
    retirosLoading ||
    pasturesLoading ||
    lotsLoading ||
    supplementsLoading ||
    reservoirsLoading;

  // Derived: filtra pastos por retiro selecionado
  const pasturesBaseForList = useMemo(() => {
    if (selectedRetiro) {
      return pastures.filter((p) => p.retiro_id === selectedRetiro);
    }
    return pastures;
  }, [pastures, selectedRetiro]);

  // Derived: filtra pastos por busca textual
  const pasturesDisplayedInList = useMemo(() => {
    const q = pastureListSearch.trim().toLowerCase();
    if (!q) return pasturesBaseForList;
    return pasturesBaseForList.filter((p) => {
      const retiroName =
        retiros.find((r) => r.id === p.retiro_id)?.name ?? '';
      const lot = lots.find((l) => l.pasture_id === p.id);
      const lotText = lot ? `${lot.name} ${String(lot.animal_count)}` : '';
      const haystack = `${p.name} ${retiroName} ${lotText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [pasturesBaseForList, pastureListSearch, retiros, lots]);

  return {
    state: {
      retiros,
      pastures,
      lots,
      supplements,
      reservoirs,
      loading,
      pasturesBaseForList,
      pasturesDisplayedInList,
      selectedRetiro,
      pastureListSearch,
    },
    actions: {
      refreshRetiros,
      refreshPastures,
      refreshLots,
      refreshSupplements,
      refreshReservoirs,
      setSelectedRetiro,
      setPastureListSearch,
    },
    computed: {
      isLoading: loading,
    },
  };
}
