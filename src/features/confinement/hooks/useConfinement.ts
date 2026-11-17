import { useMemo, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lerTabela } from '@/lib/bancoLocal';
import { semEscopo } from '@/lib/gestaoLocal';
import {
  addToQueue,
  processQueue,
  type QueuedOperation,
  type QueueResult,
} from '@/lib/offlineQueue';
import { mergeConfinementRowsByPeriod, type MergedConfinementRow, sumBy } from '@/lib/aggregation';
import { PeriodoOcupadoError, ehViolacaoDeUnicidade, outroNoMesmoPeriodo } from '@/lib/registrosMensais';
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
  const escopo = useEscopo(profile);
  const anoInicial = startDate ? Number(startDate.split('-')[0]) : null;
  const anoFinal = endDate ? Number(endDate.split('-')[0]) : null;

  // Online: servidor. Servidor fora do ar ou offline: `confinement_data` do banco do
  // aparelho, pelo escopo do perfil. A chave leva a fazenda: nunca mistura fazendas.
  const { data: rawData, loading, error, isOffline, isStale, refresh, origem } = useOfflineData<ConfinementData>({
    key: `confinement_${farmId}_${contextKey}_${retiroId ?? 'todos'}_${anoInicial ?? ''}_${anoFinal ?? ''}`,
    tableName: 'confinement_data',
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
        (await lerTabela('confinement_data', e))
          .filter((r) => r.farm_id === farmId)
          .filter((r) => !retiroId || r.retiro_id === retiroId)
          .filter((r) => (anoInicial == null || r.year >= anoInicial) && (anoFinal == null || r.year <= anoFinal))
          .map((r) => semEscopo(r) as ConfinementData)
          .sort((a, b) => b.year - a.year || b.month - a.month),
    },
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

    const payload: Partial<ConfinementData> & { farm_id: string } = {
      ...entry,
      farm_id: farmId,
    };
    if (!payload.id) delete payload.id;

    // Aviso antecipado: o período de destino já tem OUTRO lançamento deste retiro
    if (outroNoMesmoPeriodo(payload, rawData)) {
      throw new PeriodoOcupadoError('confinement', Number(payload.month), Number(payload.year));
    }

    // Offline: enfileira para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('confinement', 'upsert', payload as Record<string, unknown>);
      return { id: payload.id || crypto.randomUUID(), offline: true } as any;
    }

    // Online: grava pelo ID — editar nunca vira (nem sobrescreve) outro período
    const { data, error } = await supabase
      .from('confinement_data')
      .upsert({ ...payload, id: payload.id || crypto.randomUUID() }, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      if (ehViolacaoDeUnicidade(error)) {
        throw new PeriodoOcupadoError('confinement', Number(payload.month), Number(payload.year));
      }
      throw error;
    }
    await refresh();
    return data;
  }, [farmId, refresh, rawData]);

  const deleteEntry = useCallback(async (id: string) => {
    // Offline: enfileira a exclusão para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('confinement', 'delete', { id });
      return;
    }

    // Online: deleta diretamente no Supabase
    const { error } = await supabase
      .from('confinement_data')
      .delete()
      .eq('id', id);

    if (error) throw error;
    await refresh();
  }, [refresh]);

  /**
   * Sincroniza todas as operações pendentes de confinamento da fila offline.
   * Percorre a fila e executa upsert/delete no Supabase para cada item.
   */
  const syncOfflineQueue = useCallback(async (): Promise<QueueResult> => {
    return processQueue(async (op: QueuedOperation): Promise<boolean> => {
      // Processa apenas operações de confinamento
      if (op.entity !== 'confinement') return false;

      if (op.action === 'upsert') {
        const { error } = await supabase
          .from('confinement_data')
          .upsert(op.payload, { onConflict: 'farm_id, retiro_id, year, month' });

        if (error) throw error;
        return true;
      }

      if (op.action === 'delete') {
        const id = op.payload.id as string;
        const { error } = await supabase
          .from('confinement_data')
          .delete()
          .eq('id', id);

        if (error) throw error;
        return true;
      }

      return false;
    }, 'confinement');
  }, []);

  return {
    state: {
      data: rawData, merged, loading, error, isOffline, isStale,
      /** Lido do banco do aparelho (servidor fora do ar ou offline). */
      dadosDoAparelho: origem === 'local',
      escopo,
    },
    actions: { refresh, submitEntry, deleteEntry, syncOfflineQueue },
    computed: { metrics },
  };
}

export type { MergedConfinementRow };
