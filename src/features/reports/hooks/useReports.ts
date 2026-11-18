import { useState, useMemo } from 'react';
import { useOfflineData } from '../../../hooks/useOfflineData';
import { usePullToRefresh } from '../../../hooks/usePullToRefresh';
import { useEscopo, useMetaPacote } from '../../../hooks/useBancoLocal';
import { lerTabela } from '../../../lib/bancoLocal';
import {
  avisoJanelaOffline,
  diaSeguinte,
  inicioJanelaLocal,
  lerLotesLocais,
  lerPastosComRetiro,
  lerRetirosLocais,
  retiroIdsParaConsulta,
  semEscopo,
  type PastoComRetiro,
} from '../../../lib/gestaoLocal';
import type { DistributionLog, Profile, Lot, Pasture, Retiro, Supplement, Farm, Transferencia } from '../../../types';
import { sacosDaEntrega, totalKgEntregue } from '../utils/sacos';

/** Distribuição como volta do servidor com o join de filtro `lots!inner(farm_id)`. */
type DistribuicaoComFiltro = DistributionLog & { lots?: unknown };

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

  const farmId = profile?.farm_id ?? null;
  const escopo = useEscopo(profile);
  const { meta: metaPacote } = useMetaPacote(escopo);
  const habilitado = !!farmId;

  // ── Data Hooks (8 useOfflineData calls) ──
  // Online: servidor (paginado). Servidor fora do ar ou offline: banco local.

  // Distribuições: só da fazenda (`lots!inner(farm_id)`) e do período escolhido,
  // filtrado NO SERVIDOR (antes vinha a tabela inteira).
  const { data: distributionsRaw, loading: distLoading, isStale: distStale, refresh: refreshDistributions, origem: origemDistribuicoes } = useOfflineData<DistribuicaoComFiltro>({
    key: `history-dists-${farmId}_${contextKey}_${startDate}_${endDate}`,
    tableName: 'distributions',
    select: '*, lots!inner(farm_id)',
    filter: (q) => q
      .eq('lots.farm_id', farmId)
      .gte('delivery_date', startDate)
      .lt('delivery_date', diaSeguinte(endDate))
      .order('delivery_date', { ascending: false }),
    dependencies: [farmId, contextKey, startDate, endDate, escopo],
    enabled: habilitado,
    local: {
      escopo,
      ler: async (e) => {
        const lotesDaFazenda = new Set((await lerLotesLocais(e, farmId)).map((l) => l.id));
        return (await lerTabela('distribuicoes', e))
          .filter((d) => lotesDaFazenda.has(d.lot_id))
          .filter((d) => {
            const dia = d.delivery_date.slice(0, 10);
            return dia >= startDate && dia <= endDate;
          })
          .map((d) => semEscopo(d) as DistributionLog)
          .sort((a, b) => b.delivery_date.localeCompare(a.delivery_date));
      },
    },
  });

  // O join só serve de filtro no servidor: não vai para a tela nem para a exportação.
  const distributions = useMemo<DistributionLog[]>(
    () => distributionsRaw.map((d) => {
      if (!('lots' in d)) return d;
      const { lots: _lots, ...resto } = d;
      void _lots;
      return resto;
    }),
    [distributionsRaw],
  );

  const { data: lots, loading: lotsLoading } = useOfflineData<Lot>({
    key: `history-lots-${farmId}_${contextKey}`,
    tableName: 'lots',
    filter: (q) => q.eq('farm_id', farmId),
    dependencies: [farmId, contextKey, escopo],
    enabled: habilitado,
    local: { escopo, ler: (e) => lerLotesLocais(e, farmId) },
  });

  const { data: supplements, loading: supplementsLoading } = useOfflineData<Supplement>({
    key: `history-supplements-${farmId}_${contextKey}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', farmId),
    dependencies: [farmId, contextKey, escopo],
    enabled: habilitado,
    local: {
      escopo,
      ler: async (e) =>
        (await lerTabela('supplements', e)).filter((s) => s.farm_id === farmId).map((s) => semEscopo(s) as Supplement),
    },
  });

  const { data: pastures, loading: pasturesLoading } = useOfflineData<PastoComRetiro>({
    key: `history-pastures-${farmId}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q.select('*, retiros!inner(*)').eq('retiros.farm_id', farmId);
      const retiroIds = retiroIdsParaConsulta(profile);
      if (retiroIds) {
        query = query.in('retiro_id', retiroIds);
      }
      return query;
    },
    dependencies: [farmId, contextKey, escopo],
    enabled: habilitado,
    local: { escopo, ler: (e) => lerPastosComRetiro(e, profile) },
  });

  const { data: retiros, loading: retirosLoading } = useOfflineData<Retiro>({
    key: `history-retiros-${farmId}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', farmId);
      const retiroIds = retiroIdsParaConsulta(profile);
      if (retiroIds) {
        query = query.in('id', retiroIds);
      }
      return query;
    },
    dependencies: [farmId, contextKey, escopo],
    enabled: habilitado,
    local: { escopo, ler: (e) => lerRetirosLocais(e, profile) },
  });

  const { data: farms, loading: farmLoading, refresh: refreshFarm } = useOfflineData<Farm>({
    key: `history-farm-${farmId}`,
    tableName: 'farms',
    select: '*',
    filter: (q) => q.eq('id', farmId),
    dependencies: [farmId, escopo],
    enabled: habilitado,
    local: {
      escopo,
      ler: async (e) => (await lerTabela('farms', e)).filter((f) => f.id === farmId).map((f) => semEscopo(f) as Farm),
    },
  });

  const { data: profiles, loading: profilesLoading } = useOfflineData<Profile>({
    key: `history-profiles-${farmId}`,
    tableName: 'profiles',
    filter: (q) => q.eq('farm_id', farmId),
    dependencies: [farmId, escopo],
    enabled: habilitado,
    local: {
      escopo,
      ler: async (e) =>
        (await lerTabela('profiles', e)).filter((p) => p.farm_id === farmId).map((p) => semEscopo(p) as Profile),
    },
  });

  const { data: transfers, loading: transfersLoading } = useOfflineData<Transferencia>({
    key: `history-transfers-${farmId}_${contextKey}`,
    tableName: 'transferencias',
    filter: (q) => q.eq('farm_id', farmId).eq('status', 'concluida'),
    dependencies: [farmId, contextKey, escopo],
    enabled: habilitado,
    local: {
      escopo,
      ler: async (e) =>
        (await lerTabela('transferencias', e))
          .filter((t) => t.farm_id === farmId && t.status === 'concluida')
          .map((t) => semEscopo(t) as Transferencia),
    },
  });

  const farm = farms[0] || null;

  // ── Offline: o período fica limitado ao que está no aparelho ──
  const distribuicoesDoAparelho = origemDistribuicoes === 'local';
  const inicioJanelaAparelho = inicioJanelaLocal(metaPacote, 'distribuicoes');
  /** O período pedido começa antes do histórico que o aparelho tem. */
  const periodoAlemDoAparelho = distribuicoesDoAparelho && !!inicioJanelaAparelho && startDate < inicioJanelaAparelho;
  const avisoOffline = !distribuicoesDoAparelho
    ? null
    : periodoAlemDoAparelho
      ? `${avisoJanelaOffline('distribuicoes')} O período pedido começa antes disso: entregas anteriores a ${inicioJanelaAparelho!.split('-').reverse().join('/')} não aparecem.`
      : avisoJanelaOffline('distribuicoes');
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
    const retiroPastures = pastures.filter((p) => p.retiro_id === selectedRetiroId && activePastureIds.has(p.id));
    const pasturesWithLaunches = new Set(filteredRecords.map(r => r.lotInfo?.pasture_id));

    const withLaunches = retiroPastures.filter((p) => pasturesWithLaunches.has(p.id));
    const withoutLaunches = retiroPastures.filter((p) => !pasturesWithLaunches.has(p.id));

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

    // Offline (banco do aparelho)
    escopo,
    distribuicoesDoAparelho,
    periodoAlemDoAparelho,
    /** Texto para `<AvisoDadosLocais>`; `null` quando os dados vêm do servidor. */
    avisoOffline,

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
