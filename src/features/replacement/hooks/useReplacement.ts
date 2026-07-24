import { useMemo, useCallback, useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useOfflineData } from '@/hooks/useOfflineData';
import { mergeReplacementRowsByPeriod, type MergedReplacementRow, sumBy } from '@/lib/aggregation';
import { replacementSync, type PendingReplacement } from '../services/replacementSync';
import type { ReplacementData, Profile } from '@/types';

interface UseReplacementOptions {
  profile: Profile | null;
  retiroId?: string | null;
  startDate?: string;
  endDate?: string;
}

export function useReplacement({ profile, retiroId, startDate, endDate }: UseReplacementOptions) {
  const farmId = profile?.farm_id ?? '';

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);

  // Monitora status de conexão
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Atualiza pendingCount sempre que um evento de fila é disparado
  useEffect(() => {
    const refreshPendingCount = async () => {
      const count = await replacementSync.getPendingCount();
      setPendingCount(count);
    };

    refreshPendingCount();

    const handleQueued = () => refreshPendingCount();
    const handleSyncCompleted = () => refreshPendingCount();

    window.addEventListener('sync:queued', handleQueued);
    window.addEventListener('sync:completed', handleSyncCompleted);

    return () => {
      window.removeEventListener('sync:queued', handleQueued);
      window.removeEventListener('sync:completed', handleSyncCompleted);
    };
  }, []);

  const contextKey = profile?.role === 'foreman'
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-') ?? ''}`
    : profile?.role ?? 'guest';

  const { data: rawData, loading, error, isOffline, isStale, refresh } = useOfflineData<ReplacementData>({
    key: `replacement_${contextKey}`,
    tableName: 'replacement_data',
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

  const merged = useMemo(() => mergeReplacementRowsByPeriod(rawData), [rawData]);

  const metrics = useMemo(() => {
    if (merged.length === 0) return null;

    const totalAnimals = sumBy(merged, (r) => r.num_animals);

    const getWeighted = (key: keyof MergedReplacementRow) => {
      const valid = merged.filter((r) => (r[key] as number) != null && r.num_animals > 0);
      if (valid.length === 0) return 0;
      const sum = valid.reduce((s, r) => s + (r[key] as number) * r.num_animals, 0);
      return sum / valid.reduce((s, r) => s + r.num_animals, 0);
    };

    return {
      totalAnimals,
      avgWeight: getWeighted('avg_weight_kg'),
      avgPriceArroba: getWeighted('avg_price_arroba'),
      avgPricePerKg: getWeighted('price_per_kg'),
      totalFreight: sumBy(merged, (r) => r.freight_cost),
      totalCommission: sumBy(merged, (r) => r.commission_cost),
      periodsCount: merged.length,
    };
  }, [merged]);

  const submitEntry = useCallback(async (entry: Partial<ReplacementData>) => {
    if (!farmId) throw new Error('Fazenda não identificada');

    const payload: Partial<ReplacementData> & { farm_id: string } = {
      id: entry.id || crypto.randomUUID(),
      ...entry,
      farm_id: farmId,
    };

    // Se estiver offline, enfileira para sincronização posterior
    if (!isOnline) {
      const queueId = await replacementSync.addItem(payload as PendingReplacement, ['farm_id', 'retiro_id', 'year', 'month']);
      return { id: queueId, offline: true } as any;
    }

    // Online: salva diretamente no Supabase
    const { data, error } = await supabase
      .from('replacement_data')
      .upsert(payload, { onConflict: 'farm_id, retiro_id, year, month' })
      .select()
      .single();

    if (error) throw error;
    await refresh();
    return data;
  }, [farmId, isOnline, refresh]);

  const deleteEntry = useCallback(async (id: string) => {
    const { error } = await supabase
      .from('replacement_data')
      .delete()
      .eq('id', id);

    if (error) throw error;
    await refresh();
  }, [refresh]);

  return {
    state: { data: rawData, merged, loading, error, isOffline, isStale },
    actions: { refresh, submitEntry, deleteEntry },
    computed: { metrics, isOnline, pendingCount },
  };
}

export type { MergedReplacementRow };
