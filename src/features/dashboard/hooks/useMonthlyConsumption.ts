import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { getCachedData, cacheOfflineData } from '@/lib/CacheEngine';
import { buscarTodasAsPaginas } from '@/lib/buscarTodasAsPaginas';
import type { Profile, Transferencia } from '@/types';
import { resumoConsumo } from '../utils/calculosDashboard';

/** Linhas das consultas paginadas do dashboard. */
interface LinhaDistribuicaoDashboard {
  id: string;
  lot_id: string | null;
  amount_delivered_kg: number;
  delivery_date: string;
}
type LinhaTransferenciaDashboard = Pick<Transferencia, 'id' | 'pasture_origem_id' | 'quantidade_total' | 'destinos' | 'created_at'>;

export interface MonthlyConsumptionAvg {
  /** Consumo real médio (g/cab/dia) */
  actualGramsPerHeadDay: number;
  /** Consumo esperado médio (g/cab/dia) conforme suplementos */
  expectedGramsPerHeadDay: number;
  /** Total de kg entregues no período */
  totalDeliveredKg: number;
  /** Total de animal-days no período */
  totalAnimalDays: number;
  /** Erro, se houver */
  error: string | null;
  /** Loading state */
  loading: boolean;
}

export interface MonthlyConsumptionRange {
  /** Dia inicial do mês (1-31, default: 1) */
  startDay: number;
  /** Dia final do mês (1-31, default: hoje) */
  endDay: number;
}

const CACHE_KEY_PREFIX = 'monthly_consumption_v3';

interface DashboardCache {
  lots: any[];
  supplements: any[];
  distributions: any[];
  transfers: any[];
  cachedAt: number;
}

/**
 * Hook useMonthlyConsumption — média de consumo geral (g/cab/dia).
 *
 * Aceita intervalo de dias (startDay-endDay). Default: dia 1 até hoje.
 *
 * MESMA lógica do relatório de desvios:
 *   1. Para cada lote, obtém expectedGcabDay do suplemento
 *   2. Reconstrói histórico de animais por dia (ajustado por transferências)
 *   3. lotAnimalDays = soma de (animais × dias)
 *   4. actualGramsPerHeadDay = (totalDeliveredKg × 1000) / totalAnimalDays
 */
export function useMonthlyConsumption(
  profile: Profile | null,
  range?: MonthlyConsumptionRange,
): MonthlyConsumptionAvg & { refresh: () => Promise<void> } {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actualGramsPerHeadDay, setActualGramsPerHeadDay] = useState(0);
  const [expectedGramsPerHeadDay, setExpectedGramsPerHeadDay] = useState(0);
  const [totalDeliveredKg, setTotalDeliveredKg] = useState(0);
  const [totalAnimalDays, setTotalAnimalDays] = useState(0);

  const fetchData = useCallback(async () => {
    if (!profile?.farm_id) {
      setLoading(false);
      return;
    }

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // 0-11
    const todayDate = now.getDate();

    // Usa o range se fornecido, senão default dia 1 até hoje. Nunca além de
    // hoje: dia futuro somaria animal-dia sem consumo e derrubaria o realizado.
    const startDay = Math.min(Math.max(range?.startDay || 1, 1), todayDate);
    const endDay = Math.min(Math.max(range?.endDay || todayDate, startDay), todayDate);

    const cacheKey = `${CACHE_KEY_PREFIX}_${profile.farm_id}_${year}_${month}`;

    // ─── Cache offline-first ───
    let usedCache = false;
    try {
      const cached = await getCachedData<DashboardCache>(cacheKey);
      if (cached?.lots?.length) {
        computeFromData(cached, year, month, startDay, endDay);
        setLoading(false);
        usedCache = true;
      }
    } catch {
      /* cache miss — prossegue */
    }

    // ─── Servidor ───
    try {
      const [lotRes, suppRes, transRes] = await Promise.all([
        supabase.from('lots')
          .select('id, animal_count, pasture_id, supplement_id, created_at, arquivado_em, animais_ao_arquivar')
          .eq('farm_id', profile.farm_id),
        supabase.from('supplements')
          .select('id, consumption_g_day')
          .eq('farm_id', profile.farm_id),
        buscarTodasAsPaginas<LinhaTransferenciaDashboard>((de, ate) =>
          supabase.from('transferencias')
            .select('id, pasture_origem_id, quantidade_total, destinos, created_at')
            .eq('farm_id', profile.farm_id!)
            .eq('status', 'concluida')
            .gte('created_at', `${year - 1}-01-01`)
            .order('created_at', { ascending: true })
            .order('id', { ascending: true })
            .range(de, ate),
        ),
      ]);

      if (lotRes.error) throw lotRes.error;
      if (suppRes.error) throw suppRes.error;

      const lots = lotRes.data || [];
      const supplements = suppRes.data || [];
      const transfers = transRes;

      const lotIds = lots.map((l: any) => l.id);
      let distributions: any[] = [];
      if (lotIds.length > 0) {
        distributions = await buscarTodasAsPaginas<LinhaDistribuicaoDashboard>((de, ate) =>
          supabase
            .from('distributions')
            .select('id, lot_id, amount_delivered_kg, delivery_date')
            .in('lot_id', lotIds)
            .gte('delivery_date', `${year - 1}-01-01`)
            .order('delivery_date', { ascending: true })
            .order('id', { ascending: true })
            .range(de, ate),
        );
      }

      const cachePayload: DashboardCache = {
        lots,
        supplements,
        distributions,
        transfers,
        cachedAt: Date.now(),
      };

      computeFromData(cachePayload, year, month, startDay, endDay);
      setError(null);

      // Cachear em background
      cacheOfflineData(cacheKey, cachePayload).catch(() => {});
    } catch (err: any) {
      console.error('[useMonthlyConsumption] Erro ao buscar dados:', err);
      if (!usedCache) {
        setError(err?.message || 'Erro ao carregar dados');
      }
    } finally {
      setLoading(false);
    }

    /**
     * Lógica de cálculo — IDÊNTICA ao relatório de desvios (utils/calculosDashboard).
     */
    function computeFromData(
      data: DashboardCache,
      year: number,
      month: number,
      startDay: number,
      endDay: number,
    ) {
      const r = resumoConsumo(
        data,
        new Date(year, month, startDay),
        new Date(year, month, endDay, 23, 59, 59),
      );
      const actual = r.realizadoG ?? 0;
      const expected = r.metaG ?? 0;
      const farmTotalDeliveredKg = r.entregueKg;
      const farmTotalAnimalDays = r.diasAnimal;

      setActualGramsPerHeadDay(actual);
      setExpectedGramsPerHeadDay(expected);
      setTotalDeliveredKg(farmTotalDeliveredKg);
      setTotalAnimalDays(farmTotalAnimalDays);
    }
  }, [profile?.farm_id, range?.startDay, range?.endDay]);

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, 5 * 60 * 1000);
    return () => clearInterval(iv);
  }, [fetchData]);

  return {
    actualGramsPerHeadDay,
    expectedGramsPerHeadDay,
    totalDeliveredKg,
    totalAnimalDays,
    error,
    loading,
    refresh: fetchData,
  };
}
