import { useState, useMemo } from 'react';
import { useOfflineData } from '../../../hooks/useOfflineData';
import { usePullToRefresh } from '../../../hooks/usePullToRefresh';
import type { DistributionLog, Profile, Lot, Pasture, Retiro, Supplement, Farm } from '../../../types';
import { sacosDaEntrega, totalKgEntregue } from '../utils/sacos';

interface UseReportsOptions {
  profile: Profile | null;
}

export function useReports({ profile }: UseReportsOptions) {
  // Chave de contexto para particionamento de cache offline
  const contextKey = profile?.role === 'foreman'
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
    : (profile?.role || 'guest');

  // Filter states
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [startDate, setStartDate] = useState(firstDayOfMonth.toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(today.toISOString().split('T')[0]);
  const [selectedRetiroId, setSelectedRetiroId] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // ── Data Hooks (8 useOfflineData calls) ──

  const { data: distributions, loading: distLoading, isStale: distStale, refresh: refreshDistributions } = useOfflineData<DistributionLog>({
    key: `history-dists-${profile?.farm_id}_${contextKey}`,
    tableName: 'distributions',
    filter: (q) => q.order('delivery_date', { ascending: false }),
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: lots, loading: lotsLoading } = useOfflineData<Lot>({
    key: `history-lots-${profile?.farm_id}_${contextKey}`,
    tableName: 'lots',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: supplements, loading: supplementsLoading } = useOfflineData<Supplement>({
    key: `history-supplements-${profile?.farm_id}_${contextKey}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: pastures, loading: pasturesLoading } = useOfflineData<any>({
    key: `history-pastures-${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q.select('*, retiros!inner(*)').eq('retiros.farm_id', profile?.farm_id);
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: retiros, loading: retirosLoading } = useOfflineData<Retiro>({
    key: `history-retiros-${profile?.farm_id}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id);
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: farms, loading: farmLoading, refresh: refreshFarm } = useOfflineData<Farm>({
    key: `history-farm-${profile?.farm_id}`,
    tableName: 'farms',
    select: '*',
    filter: (q) => q.eq('id', profile?.farm_id),
    dependencies: [profile?.farm_id]
  });

  const { data: profiles, loading: profilesLoading } = useOfflineData<Profile>({
    key: `history-profiles-${profile?.farm_id}`,
    tableName: 'profiles',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id]
  });

  const { data: transfers, loading: transfersLoading } = useOfflineData<any>({
    key: `history-transfers-${profile?.farm_id}_${contextKey}`,
    tableName: 'transferencias',
    filter: (q) => q.eq('farm_id', profile?.farm_id).eq('status', 'concluida'),
    dependencies: [profile?.farm_id, contextKey]
  });

  const farm = farms[0] || null;
  const loading = distLoading || lotsLoading || pasturesLoading || retirosLoading || farmLoading || supplementsLoading || profilesLoading || transfersLoading;

  const pulling = usePullToRefresh(async () => {
    await refreshDistributions();
  });

  // ── Derived Data ──

  /** Records enriched with lot/pasture/retiro info */
  const records = useMemo(() => {
    return distributions.map(dist => {
      const lot = lots.find(l => l.id === dist.lot_id);
      const pasture = pastures.find(p => p.id === lot?.pasture_id);
      const retiro = retiros.find(r => r.id === pasture?.retiro_id);

      return {
        ...dist,
        lotInfo: lot,
        pastureInfo: pasture as unknown as Pasture,
        retiroInfo: retiro
      };
    // Mantém também a distribuição de lote que ficou sem pasto (ex.: pasto
    // excluído): ela é histórico real e aparece como "N/A" em pasto/retiro.
    // O lote arquivado mantém o pasto, então segue o caminho normal.
    }).filter(d => d.retiroInfo !== undefined || (d.lotInfo !== undefined && !d.lotInfo.pasture_id));
  }, [distributions, lots, pastures, retiros]);

  /** Records filtered by date range and retiro */
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const d = r.delivery_date.split('T')[0];
      const matchesDate = d >= startDate && d <= endDate;
      const matchesRetiro = selectedRetiroId === 'all' || r.retiroInfo?.id === selectedRetiroId;
      return matchesDate && matchesRetiro;
    });
  }, [records, startDate, endDate, selectedRetiroId]);

  /** Pasture status: which pastures have/without launches in the selected retiro */
  const pastureStatus = useMemo(() => {
    if (selectedRetiroId === 'all') return null;

    const activePastureIds = new Set(lots.filter(l => (l.animal_count || 0) > 0).map(l => l.pasture_id));
    const retiroPastures = pastures.filter((p: any) => p.retiro_id === selectedRetiroId && activePastureIds.has(p.id));
    const pasturesWithLaunches = new Set(filteredRecords.map(r => r.lotInfo?.pasture_id));

    const withLaunches = retiroPastures.filter((p: any) => pasturesWithLaunches.has(p.id));
    const withoutLaunches = retiroPastures.filter((p: any) => !pasturesWithLaunches.has(p.id));

    return { withLaunches, withoutLaunches };
  }, [selectedRetiroId, pastures, lots, filteredRecords]);

  // ── KPI Calculations ──

  const bagWeight = farm?.bag_weight_kg || 30;
  // Sacos e kg GRAVADOS em cada entrega (não sacos × peso atual do saco)
  const totalBags = filteredRecords.reduce((acc, curr) => acc + sacosDaEntrega(curr, bagWeight), 0);
  const totalKg = totalKgEntregue(filteredRecords);
  const uniquePastures = new Set(filteredRecords.map(r => r.lot_id)).size;

  // ── Selection Actions ──

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredRecords.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRecords.map(r => r.id)));
    }
  };

  const clearSelection = () => setSelectedIds(new Set());

  return {
    // Data
    distributions,
    lots,
    supplements,
    pastures,
    retiros,
    farm,
    profiles,
    transfers,
    loading,
    pulling,
    distStale,
    refreshDistributions,
    refreshFarm,

    // Derived
    records,
    filteredRecords,
    pastureStatus,

    // KPIs
    totalBags,
    totalKg,
    uniquePastures,
    bagWeight,

    // Filters
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    selectedRetiroId,
    setSelectedRetiroId,

    // Selection
    selectedIds,
    toggleSelection,
    toggleSelectAll,
    clearSelection,
  };
}
