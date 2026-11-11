import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { getCachedData, cacheOfflineData } from '@/lib/CacheEngine';
import { lotesAtivos, comSaidaDoArquivamento } from '@/entities/lots/arquivamento';
import type { Profile } from '@/types';

export interface MonthlyConsumption { month: string; kg: number; bags: number; }
export interface MonthlyHeadcount { month: string; animais: number; lotes: number; }
export interface PlanVsActual { month: string; meta: number; realizado: number; }
export interface RetiroDistribution { nome: string; kg: number; fill: string; }
export interface ChartDataResult {
  consumption: MonthlyConsumption[]; headcount: MonthlyHeadcount[];
  planVsActual: PlanVsActual[]; retiroDistribution: RetiroDistribution[];
  loading: boolean; error: string | null; refresh: () => Promise<void>;
}

const COLORS = ['#4a7c3f','#c4943a','#a83a2a','#6b5e4f','#d4a84b','#5c9a4a','#d4cec2'];
const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const ABBR: Record<string,number> = { jan:1,fev:2,mar:3,abr:4,mai:5,jun:6,jul:7,ago:8,set:9,out:10,nov:11,dez:12 };

function monthLabels(): string[] {
  const now = new Date();
  const r: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    r.push(`${MONTHS[d.getMonth()]} '${String(d.getFullYear()).slice(2)}`);
  }
  return r;
}
function monthKey(date: Date): string {
  return `${MONTHS[date.getMonth()]} '${String(date.getFullYear()).slice(2)}`;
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
    supabase.from('transferencias')
      .select('pasture_origem_id, quantidade_total, destinos, created_at')
      .eq('farm_id', profile.farm_id)
      .eq('status', 'concluida')
      .gte('created_at', `${currentYear - 1}-01-01`),
  ]);

  const lotes = lotRes.data || [];
  const supps = suppRes.data || [];
  const past = pastRes.data || [];
  const transf = transRes.data || [];

  const lotIds = lotes.map((l: any) => l.id);
  let dists: any[] = [];
  if (lotIds.length > 0) {
    const { data } = await supabase.from('distributions')
      .select('id, lot_id, amount_delivered_kg, delivery_date')
      .in('lot_id', lotIds).gte('delivery_date', `${currentYear - 1}-01-01`).order('delivery_date', { ascending: true });
    dists = data || [];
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

export function useDistributionCharts(profile: Profile | null): ChartDataResult {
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

  const chartData = useMemo(() => {
    const months = monthLabels();
    const bagWeight = 30;

    const cMap = new Map<string, { kg: number; bags: number }>();
    months.forEach(m => cMap.set(m, { kg: 0, bags: 0 }));
    distributions.forEach(d => {
      if (!d.delivery_date) return;
      const k = monthKey(new Date(d.delivery_date));
      const kg = d.amount_delivered_kg || 0;
      const cur = cMap.get(k);
      if (cur) cMap.set(k, { kg: cur.kg + kg, bags: cur.bags + Math.round(kg / bagWeight) });
    });

    const consumption: MonthlyConsumption[] = months.map(m => ({ month: m, ...(cMap.get(m) || { kg: 0, bags: 0 }) }));
    const totalAnimais = lots.reduce((s, l) => s + (l.animal_count || 0), 0);
    // Contagem de lotes do rebanho atual: arquivados ficam de fora (o histórico de consumo usa todos)
    const headcount: MonthlyHeadcount[] = months.map(m => ({ month: m, animais: totalAnimais, lotes: lotesAtivos(lots).length }));

    // Plan vs Actual: EXACT same logic as deviations PDF (per-lot, per-day, transfer-aware)
    const planVsActual: PlanVsActual[] = months.map(m => {
      const abbr = m.split(' ')[0].toLowerCase();
      const yr = parseInt(m.split(' ')[1]?.replace("'", '') || '25');
      const monthNum = ABBR[abbr] || 1;
      const yearNum = 2000 + yr;
      const startPeriod = new Date(yearNum, monthNum - 1, 1);
      // End period: last day of month, OR today for current month
      const now = new Date();
      const isCurrentMonth = (monthNum === now.getMonth() + 1 && yearNum === now.getFullYear());
      const endPeriod = isCurrentMonth
        ? new Date(yearNum, monthNum - 1, now.getDate(), 23, 59, 59)
        : new Date(yearNum, monthNum, 0, 23, 59, 59);

      const daysList: Date[] = [];
      let tmp = new Date(startPeriod);
      while (tmp <= endPeriod) { daysList.push(new Date(tmp)); tmp.setDate(tmp.getDate() + 1); }

      let totalDeliveredKg = 0;
      let totalAnimalDays = 0;
      let totalExpectedKg = 0;

      lots.forEach((lot: any) => {
        let expectedGcabDay = 0;
        if (lot.supplement_id) {
          const supp = supplements.find((s: any) => s.id === lot.supplement_id);
          if (supp) expectedGcabDay = supp.consumption_g_day || 0;
        }
        if (!expectedGcabDay) return;

        const transferenciasDoPasto = transfers
          .filter((t: any) =>
            t.pasture_origem_id === lot.pasture_id ||
            (t.destinos && t.destinos.some((d: any) => d.pasture_destino_id === lot.pasture_id))
          )
          .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        // Lote arquivado: os animais zerados contam até a data do arquivamento
        const lotTransfers = comSaidaDoArquivamento(lot, transferenciasDoPasto);

        let runningCount = lot.animal_count || 0;
        let lotAnimalDays = 0;
        let transferIdx = 0;

        for (let i = daysList.length - 1; i >= 0; i--) {
          const day = daysList[i];
          const dayStr = day.toISOString().split('T')[0];
          const dayEnd = new Date(dayStr + 'T23:59:59');

          while (transferIdx < lotTransfers.length) {
            const t = lotTransfers[transferIdx];
            const transferDate = new Date(t.created_at);
            if (transferDate >= day) {
              if (t.pasture_origem_id === lot.pasture_id) runningCount += t.quantidade_total;
              const dest = t.destinos?.find((d: any) => d.pasture_destino_id === lot.pasture_id);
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

        const lotDeliveredKg = distributions
          .filter((d: any) => d.lot_id === lot.id)
          .reduce((s: number, d: any) => {
            const dd = new Date(d.delivery_date);
            if (dd >= startPeriod && dd <= endPeriod) return s + (d.amount_delivered_kg || 0);
            return s;
          }, 0);

        totalDeliveredKg += lotDeliveredKg;
        totalAnimalDays += lotAnimalDays;
        totalExpectedKg += (expectedGcabDay * lotAnimalDays) / 1000;
      });

      const avgExpected = totalAnimalDays > 0 ? Math.round((totalExpectedKg * 1000) / totalAnimalDays) : 250;
      const actualGrams = totalAnimalDays > 0 ? Math.round((totalDeliveredKg * 1000) / totalAnimalDays) : 0;

      return { month: m, meta: avgExpected, realizado: actualGrams };
    });

    const retiroMap = new Map<string, number>();
    distributions.forEach(d => { const n = d.retiro_nome || 'Desconhecido'; retiroMap.set(n, (retiroMap.get(n) || 0) + (d.amount_delivered_kg || 0)); });
    const retiroDistribution: RetiroDistribution[] = Array.from(retiroMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([nome, kg], i) => ({ nome, kg, fill: COLORS[i % COLORS.length] }));

    return { consumption, headcount, planVsActual, retiroDistribution };
  }, [distributions, lots, supplements, transfers]);

  return { ...chartData, loading, error, refresh: fetchData };
}
