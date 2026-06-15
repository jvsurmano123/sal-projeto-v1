import { useMemo, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useOfflineData } from '@/hooks/useOfflineData';
import { mergeConfinementRowsByPeriod, type MergedConfinementRow, sumBy } from '@/lib/aggregation';
import type { ConfinementData, Profile } from '@/types';

interface UseConfinementOptions {
  profile: Profile | null;
  retiroId?: string | null;
  startDate?: string;
  endDate?: string;
}

export function useConfinement({ profile, retiroId, startDate, endDate }: UseConfinementOptions) {
  const farmId = profile?.farm_id ?? '';

  const contextKey = profile?.role === 'foreman'
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-') ?? ''}`
    : profile?.role ?? 'guest';

  const { data: rawData, loading, error, isOffline, isStale, refresh } = useOfflineData<ConfinementData>({
    key: `confinement_${contextKey}`,
    tableName: 'confinement_data',
    filter: (query: any) => {
      let q = query.eq('farm_id', farmId);
      if (retiroId) {
        q = q.eq('retiro_id', retiroId);
      }
      if (startDate) {
        q = q.gte('year', Number(startDate.split('-')[0]));
      }
      if (endDate) {
        q = q.lte('year', Number(endDate.split('-')[0]));
      }
      return q.order('year', { ascending: false }).order('month', { ascending: false });
    },
    dependencies: [farmId, retiroId, startDate, endDate],
    enabled: !!farmId,
  });

  const merged = useMemo(() => mergeConfinementRowsByPeriod(rawData), [rawData]);

  const metrics = useMemo(() => {
    if (merged.length === 0) return null;

    const totalAnimals = sumBy(merged, (r) => r.num_animals);

    // Weighted averages across all periods
    const getWeighted = (key: keyof MergedConfinementRow) => {
      const valid = merged.filter((r) => (r[key] as number) != null && r.num_animals > 0);
      if (valid.length === 0) return 0;
      const sum = valid.reduce((s, r) => s + (r[key] as number) * r.num_animals, 0);
      return sum / valid.reduce((s, r) => s + r.num_animals, 0);
    };

    return {
      totalAnimals,
      gmd: getWeighted('gmd'),
      gdc: getWeighted('gdc'),
      carcassYield: getWeighted('carcass_yield_percentage'),
      feedConversion: getWeighted('feed_conversion'),
      feedEfficiency: getWeighted('feed_efficiency'),
      carcassWeight: getWeighted('carcass_weight'),
      avgDays: Math.round(getWeighted('avg_consumption_days')),
      nutritionCost: getWeighted('nutrition_cost'),
      operationalCost: getWeighted('operational_cost'),
      avgPrice: getWeighted('avg_sale_price_arroba'),
      profit: getWeighted('profit'),
    };
  }, [merged]);

  const submitEntry = useCallback(async (entry: Partial<ConfinementData>) => {
    if (!farmId) throw new Error('Fazenda não identificada');

    const payload = {
      ...entry,
      farm_id: farmId,
    };

    const { data, error } = await supabase
      .from('confinement_data')
      .upsert(payload, { onConflict: 'farm_id, retiro_id, year, month' })
      .select()
      .single();

    if (error) throw error;
    await refresh();
    return data;
  }, [farmId, refresh]);

  const deleteEntry = useCallback(async (id: string) => {
    const { error } = await supabase
      .from('confinement_data')
      .delete()
      .eq('id', id);

    if (error) throw error;
    await refresh();
  }, [refresh]);

  return {
    state: { data: rawData, merged, loading, error, isOffline, isStale },
    actions: { refresh, submitEntry, deleteEntry },
    computed: { metrics },
  };
}

export type { MergedConfinementRow };
