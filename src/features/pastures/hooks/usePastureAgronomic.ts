import { useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useOfflineData } from '@/hooks/useOfflineData';
import { lotesAtivos } from '@/entities/lots/arquivamento';
import { getHerdContextKey } from '@/lib/offlineContext';
import type { Pasture, Lot, Profile } from '@/types';

interface EnrichedPasture extends Omit<Pasture, 'animal_category' | 'animal_sex'> {
  active_animals: number;
  average_weight_kg: number | null;
  animal_category?: string | null;
  animal_sex?: string | null;
  stocking_rate: number | null;
  retiro_name: string;
}

interface UsePastureAgronomicOptions {
  profile: Profile | null;
}

export function usePastureAgronomic({ profile }: UsePastureAgronomicOptions) {
  const farmId = profile?.farm_id ?? '';

  // Cache separado por fazenda e por contexto (capataz vê só os retiros dele)
  const contextKey = getHerdContextKey(profile);

  const { data: pasturesRaw, loading: pLoading } = useOfflineData<Pasture>({
    key: `pastures_agro_${farmId}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(id, name, farm_id)',
    filter: (query: any) => query.eq('retiros.farm_id', farmId).order('name'),
    dependencies: [farmId, contextKey],
    enabled: !!farmId,
  });

  const { data: lotsAll, loading: lLoading } = useOfflineData<Lot>({
    key: `lots_agro_${farmId}_${contextKey}`,
    tableName: 'lots',
    select: '*',
    filter: (query: any) => query.eq('farm_id', farmId),
    dependencies: [farmId, contextKey],
    enabled: !!farmId,
  });

  const { data: retirosRaw } = useOfflineData<{ id: string; name: string }>({
    key: `retiros_agro_${farmId}_${contextKey}`,
    tableName: 'retiros',
    select: 'id, name',
    filter: (query: any) => query.eq('farm_id', farmId).order('name'),
    dependencies: [farmId, contextKey],
    enabled: !!farmId,
  });

  // Ocupação do pasto considera só lotes ativos (arquivado não ocupa pasto)
  const lotsRaw = useMemo(() => lotesAtivos(lotsAll), [lotsAll]);

  const retiroNames = useMemo(() => {
    const m = new Map<string, string>();
    (retirosRaw || []).forEach((r) => m.set(r.id, r.name));
    return m;
  }, [retirosRaw]);

  const pastures = useMemo(() => {
    return (pasturesRaw || []).map((p) => {
      const pastureLots = (lotsRaw || []).filter((l) => l.pasture_id === p.id);
      const activeAnimals = pastureLots.reduce((s, l) => s + (l.animal_count || 0), 0);

      let avgWeight: number | null = null;
      let primaryCategory: string | null = null;
      let primarySex: string | null = null;

      if (pastureLots.length > 0 && activeAnimals > 0) {
        const totalWeight = pastureLots.reduce(
          (s, l) => s + (l.animal_count || 0) * (l.average_weight_kg || 0),
          0
        );
        avgWeight = totalWeight / activeAnimals;

        const maxLot = pastureLots.reduce((max, l) =>
          (l.animal_count || 0) > (max.animal_count || 0) ? l : max
        , pastureLots[0]);
        primaryCategory = maxLot?.animal_category || null;
        primarySex = maxLot?.animal_sex || null;
      }

      let stockingRate: number | null = null;
      if (activeAnimals > 0 && avgWeight && p.total_area_ha && p.total_area_ha > 0) {
        stockingRate = (activeAnimals * avgWeight) / p.total_area_ha;
      }

      return {
        ...p,
        active_animals: activeAnimals,
        average_weight_kg: avgWeight,
        animal_category: p.animal_category || primaryCategory,
        animal_sex: p.animal_sex || primarySex,
        stocking_rate: stockingRate,
        retiro_name: retiroNames.get(p.retiro_id) || (p as any).retiros?.name || 'NI',
      };
    });
  }, [pasturesRaw, lotsRaw, retiroNames]);

  const loading = pLoading || lLoading;

  const updatePasture = async (id: string, updates: Partial<Pasture>) => {
    const { error } = await supabase
      .from('pastures')
      .update(updates)
      .eq('id', id);

    if (error) throw error;
  };

  return {
    state: { pastures, loading, allPastures: pasturesRaw || [], lots: lotsRaw || [] },
    actions: { updatePasture },
    computed: { retiroNames },
  };
}

export type { EnrichedPasture };
