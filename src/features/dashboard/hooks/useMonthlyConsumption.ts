import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { buscarTodasAsPaginas } from '@/lib/buscarTodasAsPaginas';
import { useEscopo } from '@/hooks/useBancoLocal';
import type { Profile, Transferencia } from '@/types';
import {
  resumoConsumo,
  type DistribuicaoDashboard,
  type MorteDashboard,
  type NascimentoDashboard,
  type LoteDashboard,
  type SuplementoDashboard,
  type TransferenciaDashboard,
} from '../utils/calculosDashboard';
import { carregarGraficosDoAparelho } from './useDistributionCharts';
import { carregarMovimentosDoServidor } from './movimentosDoRebanho';

/** Linhas das consultas paginadas do dashboard. */
interface LinhaDistribuicaoDashboard {
  id: string;
  lot_id: string;
  amount_delivered_kg: number;
  delivery_date: string;
  cocho_bags_added?: number | null;
  reservoir_bags_added?: number | null;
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
  /** Calculado com o banco do aparelho (servidor fora do ar ou offline). */
  dadosDoAparelho: boolean;
}

export interface MonthlyConsumptionRange {
  /** Dia inicial do mês (1-31, default: 1) */
  startDay: number;
  /** Dia final do mês (1-31, default: hoje) */
  endDay: number;
}

interface DadosConsumo {
  lots: LoteDashboard[];
  supplements: SuplementoDashboard[];
  distributions: DistribuicaoDashboard[];
  transfers: TransferenciaDashboard[];
  mortes: MorteDashboard[];
  nascimentos: NascimentoDashboard[];
}

/**
 * Hook useMonthlyConsumption — média de consumo geral (g/cab/dia).
 *
 * Aceita intervalo de dias (startDay-endDay). Default: dia 1 até hoje.
 *
 * MESMA lógica do relatório de desvios:
 *   1. Para cada lote, obtém expectedGcabDay do suplemento
 *   2. Reconstrói histórico de animais por dia (ajustado por transferências, mortes e nascimentos)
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

  const escopo = useEscopo(profile);
  const [dadosDoAparelho, setDadosDoAparelho] = useState(false);
  /** Resultado do servidor já na tela (fazenda + período): um erro depois não o apaga. */
  const temDadoDoServidorRef = useRef<string | null>(null);

  const fetchData = useCallback(async () => {
    const farmId = profile?.farm_id;
    if (!farmId) {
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
    const chaveResultado = `${farmId}:${year}-${month}:${startDay}-${endDay}`;

    /**
     * Lógica de cálculo — IDÊNTICA ao relatório de desvios (utils/calculosDashboard).
     */
    const computeFromData = (data: DadosConsumo) => {
      const r = resumoConsumo(
        data,
        new Date(year, month, startDay),
        new Date(year, month, endDay, 23, 59, 59),
      );
      setActualGramsPerHeadDay(r.realizadoG ?? 0);
      setExpectedGramsPerHeadDay(r.metaG ?? 0);
      setTotalDeliveredKg(r.entregueKg);
      setTotalAnimalDays(r.diasAnimal);
    };

    // ─── Online: servidor ───
    if (navigator.onLine) {
      try {
        const [lotRes, suppRes, transRes, movimentos] = await Promise.all([
          buscarTodasAsPaginas<LoteDashboard>((de, ate) =>
            supabase.from('lots')
              .select('id, animal_count, pasture_id, supplement_id, created_at, arquivado_em, animais_ao_arquivar')
              .eq('farm_id', farmId)
              .order('id', { ascending: true })
              .range(de, ate),
          ),
          supabase.from('supplements')
            .select('id, consumption_g_day')
            .eq('farm_id', farmId),
          buscarTodasAsPaginas<LinhaTransferenciaDashboard>((de, ate) =>
            supabase.from('transferencias')
              .select('id, pasture_origem_id, quantidade_total, destinos, created_at')
              .eq('farm_id', farmId)
              .eq('status', 'concluida')
              .gte('created_at', `${year - 1}-01-01`)
              .order('created_at', { ascending: true })
              .order('id', { ascending: true })
              .range(de, ate),
          ),
          carregarMovimentosDoServidor(farmId, `${year - 1}-01-01`),
        ]);

        if (suppRes.error) throw suppRes.error;

        const lots = lotRes;
        const supplements = (suppRes.data ?? []) as SuplementoDashboard[];

        const lotIds = lots.map((l) => l.id);
        let distributions: LinhaDistribuicaoDashboard[] = [];
        if (lotIds.length > 0) {
          distributions = await buscarTodasAsPaginas<LinhaDistribuicaoDashboard>((de, ate) =>
            supabase
              .from('distributions')
              .select('id, lot_id, amount_delivered_kg, delivery_date, cocho_bags_added, reservoir_bags_added')
              .in('lot_id', lotIds)
              .gte('delivery_date', `${year - 1}-01-01`)
              .order('delivery_date', { ascending: true })
              .order('id', { ascending: true })
              .range(de, ate),
          );
        }

        computeFromData({ lots, supplements, distributions, transfers: transRes, ...movimentos });
        temDadoDoServidorRef.current = chaveResultado;
        setDadosDoAparelho(false);
        setError(null);
        setLoading(false);
        return;
      } catch (err) {
        console.error('[useMonthlyConsumption] Erro ao buscar dados:', err);
        // Um erro de consulta nunca substitui o resultado bom já na tela.
        if (temDadoDoServidorRef.current === chaveResultado) {
          setLoading(false);
          return;
        }
      }
    }

    // ─── Servidor fora do ar ou offline: banco local (pacote de campo) ───
    try {
      if (!escopo) throw new Error('Sem dados do campo neste aparelho');
      computeFromData(await carregarGraficosDoAparelho(escopo, farmId));
      setDadosDoAparelho(true);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  }, [profile?.farm_id, range?.startDay, range?.endDay, escopo]);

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
    dadosDoAparelho,
    refresh: fetchData,
  };
}
