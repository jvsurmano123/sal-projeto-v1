import { useMemo, useCallback, useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lerTabela } from '@/lib/bancoLocal';
import { semEscopo } from '@/lib/gestaoLocal';
import {
  addToQueue,
  processQueue,
  getQueueCount,
  type QueuedOperation,
  type QueueResult,
} from '@/lib/offlineQueue';
import { mergeReplacementRowsByPeriod, type MergedReplacementRow, sumBy } from '@/lib/aggregation';
import { PeriodoOcupadoError, ehViolacaoDeUnicidade, outroNoMesmoPeriodo } from '@/lib/registrosMensais';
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
      const count = await getQueueCount();
      setPendingCount(count);
    };

    refreshPendingCount();

    const handleQueued = () => refreshPendingCount();
    const handleCompleted = () => refreshPendingCount();

    window.addEventListener('offline-queue:changed', handleQueued);
    window.addEventListener('offline-queue:completed', handleCompleted);

    return () => {
      window.removeEventListener('offline-queue:changed', handleQueued);
      window.removeEventListener('offline-queue:completed', handleCompleted);
    };
  }, []);

  const contextKey = profile?.role === 'foreman'
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-') ?? ''}`
    : profile?.role ?? 'guest';
  const escopo = useEscopo(profile);
  const anoInicial = startDate ? Number(startDate.split('-')[0]) : null;
  const anoFinal = endDate ? Number(endDate.split('-')[0]) : null;

  // Online: servidor. Servidor fora do ar ou offline: `replacement_data` do banco do
  // aparelho, pelo escopo do perfil. A chave leva a fazenda: nunca mistura fazendas.
  const { data: rawData, loading, error, isOffline, isStale, refresh, origem } = useOfflineData<ReplacementData>({
    key: `replacement_${farmId}_${contextKey}_${retiroId ?? 'todos'}_${anoInicial ?? ''}_${anoFinal ?? ''}`,
    tableName: 'replacement_data',
    filter: (query) => {
      let q = query.eq('farm_id', farmId);
      if (retiroId) {
        q = q.eq('retiro_id', retiroId);
      }
      if (anoInicial) {
        q = q.gte('year', anoInicial);
      }
      if (anoFinal) {
        q = q.lte('year', anoFinal);
      }
      return q.order('year', { ascending: false }).order('month', { ascending: false });
    },
    dependencies: [farmId, retiroId, anoInicial, anoFinal, escopo],
    enabled: !!farmId,
    local: {
      escopo,
      ler: async (e) =>
        (await lerTabela('replacement_data', e))
          .filter((r) => r.farm_id === farmId)
          .filter((r) => !retiroId || r.retiro_id === retiroId)
          .filter((r) => (anoInicial == null || r.year >= anoInicial) && (anoFinal == null || r.year <= anoFinal))
          .map((r) => semEscopo(r) as ReplacementData)
          .sort((a, b) => b.year - a.year || b.month - a.month),
    },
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
      ...entry,
      id: entry.id || crypto.randomUUID(),
      farm_id: farmId,
    };

    // Aviso antecipado: o período de destino já tem OUTRO lançamento deste retiro
    if (outroNoMesmoPeriodo(payload, rawData)) {
      throw new PeriodoOcupadoError('replacement', Number(payload.month), Number(payload.year));
    }

    // Offline: enfileira para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('replacement', 'upsert', payload as Record<string, unknown>);
      return { id: payload.id, offline: true } as any;
    }

    // Online: grava pelo ID — editar nunca vira (nem sobrescreve) outro período
    const { data, error } = await supabase
      .from('replacement_data')
      .upsert({ ...payload, id: payload.id || crypto.randomUUID() }, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      if (ehViolacaoDeUnicidade(error)) {
        throw new PeriodoOcupadoError('replacement', Number(payload.month), Number(payload.year));
      }
      throw error;
    }
    await refresh();
    return data;
  }, [farmId, refresh, rawData]);

  const deleteEntry = useCallback(async (id: string) => {
    // Offline: enfileira a exclusão para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('replacement', 'delete', { id });
      return;
    }

    // Online: deleta diretamente no Supabase
    const { error } = await supabase
      .from('replacement_data')
      .delete()
      .eq('id', id);

    if (error) throw error;
    await refresh();
  }, [refresh]);

  /**
   * Sincroniza todas as operações pendentes de reposição (replacement) da fila offline.
   * Percorre a fila e executa upsert/delete no Supabase para cada item.
   */
  const syncOfflineQueue = useCallback(async (): Promise<QueueResult> => {
    return processQueue(async (op: QueuedOperation): Promise<boolean> => {
      // Processa apenas operações de replacement
      if (op.entity !== 'replacement') return false;

      if (op.action === 'upsert') {
        const { error } = await supabase
          .from('replacement_data')
          .upsert(op.payload, { onConflict: 'farm_id, retiro_id, year, month' });

        if (error) throw error;
        return true;
      }

      if (op.action === 'delete') {
        const id = op.payload.id as string;
        const { error } = await supabase
          .from('replacement_data')
          .delete()
          .eq('id', id);

        if (error) throw error;
        return true;
      }

      return false;
    }, 'replacement');
  }, []);

  return {
    state: {
      data: rawData, merged, loading, error, isOffline, isStale,
      /** Lido do banco do aparelho (servidor fora do ar ou offline). */
      dadosDoAparelho: origem === 'local',
      escopo,
    },
    actions: { refresh, submitEntry, deleteEntry, syncOfflineQueue },
    computed: { metrics, isOnline, pendingCount },
  };
}

export type { MergedReplacementRow };
