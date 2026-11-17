import { useMemo, useState } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { lotesAtivos } from '@/entities/lots/arquivamento';
import { mapaLoteAtivoPorPasto } from '@/entities/lots/loteDoPasto';
import { getHerdContextKey } from '@/lib/offlineContext';
import type { Lot, Pasture, Profile, Reservoir, Retiro, Supplement } from '@/types';

interface UsePasturesProps {
  profile: Profile | null;
}

export function usePastures({ profile }: UsePasturesProps) {
  const [selectedRetiro, setSelectedRetiro] = useState<string>('');
  const [pastureListSearch, setPastureListSearch] = useState('');

  // Chave de contexto para particionamento de cache offline (a mesma do pré-cache)
  const contextKey = getHerdContextKey(profile);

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
    // Só cochos de pastos desta fazenda (o join permite filtrar pela fazenda do retiro)
    select: 'id, pasture_id, name, capacity_kg, pastures!inner(retiros!inner(farm_id))',
    filter: (q) => q.eq('pastures.retiros.farm_id', profile?.farm_id),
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

  // Lote ativo de cada pasto (um lote ativo por pasto)
  const lotePorPasto = useMemo(() => mapaLoteAtivoPorPasto(lots), [lots]);

  // Derived: filtra pastos por busca textual
  const pasturesDisplayedInList = useMemo(() => {
    const q = pastureListSearch.trim().toLowerCase();
    if (!q) return pasturesBaseForList;
    const retiroNames = new Map(retiros.map((r) => [r.id, r.name]));
    return pasturesBaseForList.filter((p) => {
      const retiroName = retiroNames.get(p.retiro_id) ?? '';
      const lot = lotePorPasto.get(p.id);
      const lotText = lot ? `${lot.name} ${String(lot.animal_count)}` : '';
      const haystack = `${p.name} ${retiroName} ${lotText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [pasturesBaseForList, pastureListSearch, retiros, lotePorPasto]);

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
