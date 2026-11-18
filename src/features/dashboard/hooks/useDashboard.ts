import { useMemo } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lotesAtivos } from '@/entities/lots/arquivamento';
import { lerTabela } from '@/lib/bancoLocal';
import {
  lerLotesLocais,
  lerPastosComRetiro,
  lerRetirosLocais,
  retiroIdsParaConsulta,
  semEscopo,
  type PastoComRetiro,
} from '@/lib/gestaoLocal';
import type { Lot, Farm, Profile, Retiro, Supplement } from '@/types';

/**
 * Hook useDashboard — encapsula toda a lógica de dados do Dashboard.
 *
 * Pattern: { state, actions, computed }
 * - 5 useOfflineData calls (lots, retiros, pastures, farms, supplements)
 * - Online lê do servidor; servidor fora do ar ou offline → banco local
 *   (pacote de campo), e `state.dadosDoAparelho` fica `true`.
 * - enrichedLots: lotes com pastures e supplements relacionados (useMemo)
 * - computed: totalAnimals, totalWeeklyKg, totalBags, totalTrips
 */
export function useDashboard(profile: Profile | null) {
  // Chave de contexto para particionamento de cache offline
  const contextKey =
    profile?.role === 'foreman'
      ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
      : profile?.role || 'guest';
  const escopo = useEscopo(profile);
  const farmId = profile?.farm_id;

  // ─── 1. Lots ────────────────────────────────────────────────────────────────
  const {
    data: lotsRaw,
    loading: lotsLoading,
    refresh: refreshLots,
    origem: origemLotes,
  } = useOfflineData<Lot>({
    key: `lots_${profile?.farm_id}_${contextKey}`,
    tableName: 'lots',
    select: '*',
    filter: (q) => {
      // O RLS já cuida de filtrar os lotes pelos retiros permitidos para o Capataz.
      // Adicionamos apenas o filtro de farm_id para garantir consistência.
      return q.eq('farm_id', profile?.farm_id);
    },
    dependencies: [profile?.farm_id, contextKey, escopo],
    enabled: !!profile?.farm_id,
    local: { escopo, ler: (e) => lerLotesLocais(e, farmId) },
  });

  // Lotes arquivados não entram nos números do rebanho atual
  const lots = useMemo(() => lotesAtivos(lotsRaw), [lotsRaw]);

  // ─── 2. Retiros ─────────────────────────────────────────────────────────────
  const { data: retiros, loading: retirosLoading, origem: origemRetiros } = useOfflineData<Retiro>({
    key: `retiros_${profile?.farm_id}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id).order('name');
      const retiroIds = retiroIdsParaConsulta(profile);
      if (retiroIds) {
        query = query.in('id', retiroIds);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey, escopo],
    enabled: !!profile?.farm_id,
    local: { escopo, ler: (e) => lerRetirosLocais(e, profile) },
  });

  // ─── 3. Pastures ────────────────────────────────────────────────────────────
  const { data: pastures, loading: pasturesLoading, origem: origemPastos } = useOfflineData<PastoComRetiro>({
    key: `pastures_${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    filter: (q) => {
      let query = q
        .select('*, retiros!inner(*)')
        .eq('retiros.farm_id', profile?.farm_id);
      const retiroIds = retiroIdsParaConsulta(profile);
      if (retiroIds) {
        query = query.in('retiro_id', retiroIds);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey, escopo],
    enabled: !!profile?.farm_id,
    local: { escopo, ler: (e) => lerPastosComRetiro(e, profile) },
  });

  // ─── 4. Farms ───────────────────────────────────────────────────────────────
  const {
    data: farms,
    loading: farmLoading,
    refresh: refreshFarm,
    origem: origemFazenda,
  } = useOfflineData<Farm>({
    key: `farm_${profile?.farm_id}`,
    tableName: 'farms',
    filter: (q) => q.eq('id', profile?.farm_id),
    dependencies: [profile?.farm_id, escopo],
    enabled: !!profile?.farm_id,
    local: {
      escopo,
      ler: async (e) => (await lerTabela('farms', e)).filter((f) => f.id === farmId).map((f) => semEscopo(f) as Farm),
    },
  });

  // ─── 5. Supplements ─────────────────────────────────────────────────────────
  const { data: supplements, loading: supplementsLoading, origem: origemSuplementos } = useOfflineData<Supplement>({
    key: `supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id, escopo],
    enabled: !!profile?.farm_id,
    local: {
      escopo,
      ler: async (e) =>
        (await lerTabela('supplements', e)).filter((s) => s.farm_id === farmId).map((s) => semEscopo(s) as Supplement),
    },
  });

  // ─── Derived data ───────────────────────────────────────────────────────────
  const dadosDoAparelho = [origemLotes, origemRetiros, origemPastos, origemFazenda, origemSuplementos].includes('local');
  const farm = farms.length > 0 ? farms[0] : null;
  const loading =
    lotsLoading || farmLoading || retirosLoading || pasturesLoading || supplementsLoading;

  // Enriquecemos os dados dos lotes com os dados das tabelas relacionadas.
  // Isso resolve problemas de RLS em junções (joins) e garante consistência offline.
  const enrichedLots = useMemo(() => {
    return lots.map((l) => {
      const pasture = pastures.find((p) => p.id === l.pasture_id);
      const suppl = supplements.find((s) => s.id === l.supplement_id);
      return {
        ...l,
        pastures: pasture || null,
        supplements: suppl || null,
      };
    });
  }, [lots, pastures, supplements]);

  // ─── Computed values ────────────────────────────────────────────────────────
  const totalAnimals = enrichedLots.reduce(
    (acc, l) => acc + (l.animal_count || 0),
    0,
  );

  const totalWeeklyKg = enrichedLots.reduce((acc, l) => {
    const consumption = l.supplements?.consumption_g_day || 0;
    return acc + ((l.animal_count || 0) * consumption * 7) / 1000;
  }, 0);

  const bagWeight = farm?.bag_weight_kg || 30;
  const vehicleCapacity = farm?.vehicle_capacity_kg || 1000;

  const totalBags = Math.ceil(totalWeeklyKg / bagWeight);
  const totalTrips = Math.ceil(totalWeeklyKg / vehicleCapacity);

  // ─── Return pattern { state, actions, computed } ────────────────────────────
  return {
    state: {
      lots,
      retiros,
      pastures,
      farms,
      supplements,
      enrichedLots,
      farm,
      loading,
      /** Algum dado veio do banco do aparelho (servidor fora do ar ou offline). */
      dadosDoAparelho,
      escopo,
    },
    actions: {
      refreshLots,
      refreshFarm,
    },
    computed: {
      totalAnimals,
      totalWeeklyKg,
      totalBags,
      totalTrips,
    },
  };
}
