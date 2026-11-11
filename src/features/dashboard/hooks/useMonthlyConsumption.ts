import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { getCachedData, cacheOfflineData } from '@/lib/CacheEngine';
import type { Profile } from '@/types';
import { comSaidaDoArquivamento } from '@/entities/lots/arquivamento';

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

    // Usa o range se fornecido, senão default dia 1 até hoje
    const startDay = range?.startDay || 1;
    const endDay = range?.endDay || todayDate;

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
        supabase.from('transferencias')
          .select('pasture_origem_id, quantidade_total, destinos, created_at')
          .eq('farm_id', profile.farm_id)
          .eq('status', 'concluida')
          .gte('created_at', `${year - 1}-01-01`),
      ]);

      if (lotRes.error) throw lotRes.error;
      if (suppRes.error) throw suppRes.error;
      if (transRes.error) throw transRes.error;

      const lots = lotRes.data || [];
      const supplements = suppRes.data || [];
      const transfers = transRes.data || [];

      const lotIds = lots.map((l: any) => l.id);
      let distributions: any[] = [];
      if (lotIds.length > 0) {
        const { data: distData, error: distError } = await supabase
          .from('distributions')
          .select('id, lot_id, amount_delivered_kg, delivery_date')
          .in('lot_id', lotIds)
          .gte('delivery_date', `${year - 1}-01-01`)
          .order('delivery_date', { ascending: true });
        if (distError) throw distError;
        distributions = distData || [];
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
     * Lógica de cálculo — IDÊNTICA ao relatório de desvios.
     */
    function computeFromData(
      data: DashboardCache,
      year: number,
      month: number,
      startDay: number,
      endDay: number,
    ) {
      const { lots, supplements, distributions, transfers } = data;

      const startPeriod = new Date(year, month, startDay);
      const endPeriod = new Date(year, month, endDay, 23, 59, 59);

      const daysList: Date[] = [];
      const tmp = new Date(startPeriod);
      while (tmp <= endPeriod) {
        daysList.push(new Date(tmp));
        tmp.setDate(tmp.getDate() + 1);
      }

      let farmTotalDeliveredKg = 0;
      let farmTotalAnimalDays = 0;
      let farmTotalExpectedKg = 0;

      lots.forEach((lot: any) => {
        // expectedGcabDay do suplemento
        let expectedGcabDay = 0;
        if (lot.supplement_id) {
          const supp = supplements.find((s: any) => s.id === lot.supplement_id);
          if (supp) expectedGcabDay = supp.consumption_g_day || 0;
        }
        if (!expectedGcabDay) return;

        // Transferências relevantes para este pasto
        const transferenciasDoPasto = transfers
          .filter((t: any) =>
            t.pasture_origem_id === lot.pasture_id ||
            (t.destinos && t.destinos.some((d: any) => d.pasture_destino_id === lot.pasture_id)),
          )
          .sort((a: any, b: any) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
          );
        // Lote arquivado: os animais zerados contam até a data do arquivamento
        const lotTransfers = comSaidaDoArquivamento(lot, transferenciasDoPasto);

        let runningCount = lot.animal_count || 0;
        let lotAnimalDays = 0;
        let transferIdx = 0;

        // Percorre dias de trás para frente reconstruindo histórico
        // LÓGICA IDÊNTICA a DistributionHistory.tsx (relatório de desvios)
        for (let i = daysList.length - 1; i >= 0; i--) {
          const day = daysList[i];
          const dayStr = day.toISOString().split('T')[0];
          const dayStart = new Date(dayStr + 'T00:00:00');
          const dayEnd = new Date(dayStr + 'T23:59:59');

          while (transferIdx < lotTransfers.length) {
            const t = lotTransfers[transferIdx];
            const transferDate = new Date(t.created_at);
            if (transferDate >= dayStart) {
              if (t.pasture_origem_id === lot.pasture_id) {
                runningCount += t.quantidade_total;
              }
              const dest = t.destinos?.find(
                (d: any) => d.pasture_destino_id === lot.pasture_id,
              );
              if (dest) runningCount -= dest.quantidade;
              transferIdx++;
            } else break;
          }

          const countForDay = Math.max(0, runningCount);
          const lotCreatedAt = new Date(lot.created_at || '1970-01-01T00:00:00');
          if (dayEnd >= lotCreatedAt) {
            lotAnimalDays += countForDay;
          }
        }

        if (lotAnimalDays <= 0) return;

        // Kg entregues para este lote no período
        const lotDeliveredKg = distributions
          .filter((d: any) => d.lot_id === lot.id)
          .reduce((s: number, d: any) => {
            const dd = new Date(d.delivery_date);
            if (dd >= startPeriod && dd <= endPeriod) {
              return s + (d.amount_delivered_kg || 0);
            }
            return s;
          }, 0);

        farmTotalDeliveredKg += lotDeliveredKg;
        farmTotalAnimalDays += lotAnimalDays;
        farmTotalExpectedKg += (expectedGcabDay * lotAnimalDays) / 1000;
      });

      const actual =
        farmTotalAnimalDays > 0
          ? Math.round((farmTotalDeliveredKg * 1000) / farmTotalAnimalDays)
          : 0;
      const expected =
        farmTotalAnimalDays > 0
          ? Math.round((farmTotalExpectedKg * 1000) / farmTotalAnimalDays)
          : 0;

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
