import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { getCachedData, cacheOfflineData } from '@/lib/CacheEngine';
import { buscarTodasAsPaginas } from '@/lib/buscarTodasAsPaginas';
import { calcularGraficosDashboard } from '../utils/calculosDashboard';
import type { Profile, Transferencia } from '@/types';

/** Linhas das consultas paginadas do dashboard. */
interface LinhaDistribuicaoDashboard {
  id: string;
  lot_id: string | null;
  amount_delivered_kg: number;
  delivery_date: string;
}
type LinhaTransferenciaDashboard = Pick<Transferencia, 'id' | 'pasture_origem_id' | 'quantidade_total' | 'destinos' | 'created_at'>;

export interface MonthlyConsumption { month: string; kg: number; bags: number; }
export interface MonthlyHeadcount { month: string; animais: number; lotes: number; }
/** `null` = mês sem animal-dia (sem lote com suplemento): não há meta nem realizado. */
export interface PlanVsActual { month: string; meta: number | null; realizado: number | null; }
export interface RetiroDistribution { nome: string; kg: number; fill: string; }
export interface ChartDataResult {
  consumption: MonthlyConsumption[]; headcount: MonthlyHeadcount[];
  planVsActual: PlanVsActual[]; retiroDistribution: RetiroDistribution[];
  loading: boolean; error: string | null; refresh: () => Promise<void>;
}


/** Interface do objeto salvo no cache offline */
interface DashboardCache {
  retiros: any[];
  lots: any[];
  supplements: any[];
  pastures: any[];
  transferencias: any[];
  distributions: any[];
  cachedAt: number;
}

/** Resultado processado vindo do cache ou do servidor */
interface DashboardData {
  distributions: any[];
  lots: any[];
  supplements: any[];
  transfers: any[];
}

/**
 * Carrega todos os 6 datasets do CacheEngine via chave composta 'dashboard_{farmId}'.
 * Reconstroi o enriquecimento (retiro_nome) igual à lógica do servidor.
 */
async function loadFromCache(profile: Profile | null): Promise<DashboardData | null> {
  if (!profile?.farm_id) return null;

  try {
    const cached = await getCachedData<DashboardCache>('dashboard', profile.farm_id);
    if (!cached) return null;

    const retiros = cached.retiros || [];
    const pastures = cached.pastures || [];
    const lots = cached.lots || [];
    const dists = cached.distributions || [];

    const retiroMap = new Map(retiros.map((r: any) => [r.id, r.name]));
    const pastureMap = new Map(pastures.map((p: any) => [p.id, retiroMap.get(p.retiro_id) || 'Desconhecido']));
    const lotMap = new Map(lots.map((l: any) => [l.id, l]));

    const enriched = dists.map((d: any) => ({
      ...d,
      retiro_nome: pastureMap.get(lotMap.get(d.lot_id)?.pasture_id) || 'Desconhecido',
    }));

    return {
      distributions: enriched,
      lots,
      supplements: cached.supplements || [],
      transfers: cached.transferencias || [],
    };
  } catch {
    return null;
  }
}

/**
 * Executa as 6 consultas ao Supabase (lógica original).
 * Salva o resultado completo no cache offline antes de retornar.
 */
async function loadFromServer(profile: Profile | null): Promise<DashboardData | null> {
  if (!profile?.farm_id) return null;

  const currentYear = new Date().getFullYear();

  const retRes = await supabase.from('retiros').select('id, name').eq('farm_id', profile.farm_id);
  const retiroIds = retRes.data?.map((r: any) => r.id) || [];

  const [lotRes, suppRes, pastRes, transRes] = await Promise.all([
    supabase.from('lots').select('id, animal_count, pasture_id, supplement_id, created_at, arquivado_em, animais_ao_arquivar').eq('farm_id', profile.farm_id),
    supabase.from('supplements').select('id, consumption_g_day').eq('farm_id', profile.farm_id),
    retiroIds.length > 0
      ? supabase.from('pastures').select('id, name, retiro_id').in('retiro_id', retiroIds)
      : Promise.resolve({ data: [] }),
    buscarTodasAsPaginas<LinhaTransferenciaDashboard>((de, ate) =>
      supabase.from('transferencias')
        .select('id, pasture_origem_id, quantidade_total, destinos, created_at')
        .eq('farm_id', profile.farm_id!)
        .eq('status', 'concluida')
        .gte('created_at', `${currentYear - 1}-01-01`)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(de, ate),
    ),
  ]);

  // Erro em qualquer consulta: não mostra (nem grava no cache) dado incompleto.
  if (retRes.error) throw retRes.error;
  if (lotRes.error) throw lotRes.error;
  if (suppRes.error) throw suppRes.error;
  if ('error' in pastRes && pastRes.error) throw pastRes.error;

  const lotes = lotRes.data || [];
  const supps = suppRes.data || [];
  const past = pastRes.data || [];
  const transf = transRes;

  const lotIds = lotes.map((l: any) => l.id);
  let dists: any[] = [];
  if (lotIds.length > 0) {
    dists = await buscarTodasAsPaginas<LinhaDistribuicaoDashboard>((de, ate) =>
      supabase.from('distributions')
        .select('id, lot_id, amount_delivered_kg, delivery_date')
        .in('lot_id', lotIds)
        .gte('delivery_date', `${currentYear - 1}-01-01`)
        .order('delivery_date', { ascending: true })
        .order('id', { ascending: true })
        .range(de, ate),
    );
  }

  const retiroMap = new Map(retRes.data?.map((r: any) => [r.id, r.name]));
  const pastureMap = new Map(past.map((p: any) => [p.id, retiroMap.get(p.retiro_id) || 'Desconhecido']));
  const lotMap = new Map(lotes.map((l: any) => [l.id, l]));

  const enrichedDistributions = dists.map((d: any) => ({
    ...d,
    retiro_nome: pastureMap.get(lotMap.get(d.lot_id)?.pasture_id) || 'Desconhecido',
  }));

  // Salva no cache offline (ignora erro de escrita)
  try {
    await cacheOfflineData('dashboard', {
      retiros: retRes.data || [],
      lots: lotes,
      supplements: supps,
      pastures: past,
      transferencias: transf,
      distributions: dists,
      cachedAt: Date.now(),
    } satisfies DashboardCache, { contextKey: profile.farm_id });
  } catch {
    // Falha ao cachear não deve impedir o retorno dos dados
  }

  return {
    distributions: enrichedDistributions,
    lots: lotes,
    supplements: supps,
    transfers: transf,
  };
}

/**
 * @param bagWeightKg peso do saco da fazenda — só para estimar sacos de
 *   registros antigos sem sacos gravados (os novos usam os sacos gravados).
 */
export function useDistributionCharts(profile: Profile | null, bagWeightKg?: number | null): ChartDataResult {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [distributions, setDistributions] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [supplements, setSupplements] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);

  const fetchData = async () => {
    if (!profile?.farm_id) { setLoading(false); return; }
    setError(null);

    // ─── Passo 1: cache primeiro (UI instantânea) ─────────────
    const cachedData = await loadFromCache(profile);
    if (cachedData) {
      setDistributions(cachedData.distributions);
      setLots(cachedData.lots);
      setSupplements(cachedData.supplements);
      setTransfers(cachedData.transfers);
      setLoading(false); // Mostra dados do cache imediatamente
    } else {
      setLoading(true); // Sem cache → mostra loading
    }

    // ─── Passo 2: se online, busca do servidor em background ──
    if (navigator.onLine) {
      try {
        const freshData = await loadFromServer(profile);
        if (freshData) {
          setDistributions(freshData.distributions);
          setLots(freshData.lots);
          setSupplements(freshData.supplements);
          setTransfers(freshData.transfers);
        }
        setError(null);
      } catch (e: any) {
        // Só marca erro se não havia cache (usuário vê dados vazios)
        if (!cachedData) {
          setError(e?.message || 'Erro ao carregar dados');
        }
      } finally {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, 5 * 60 * 1000);
    return () => clearInterval(iv);
  }, [profile?.farm_id]);

  // Cálculo puro (utils/calculosDashboard): janela de 12 meses, efetivo
  // reconstruído mês a mês, meta só onde há animal-dia, sacos gravados.
  const chartData = useMemo(
    () => calcularGraficosDashboard({ lots, supplements, transfers, distributions, bagWeightKg }),
    [distributions, lots, supplements, transfers, bagWeightKg],
  );

  return { ...chartData, loading, error, refresh: fetchData };
}
