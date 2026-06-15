import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';

export interface MonthlyConsumption {
  month: string;
  kg: number;
  bags: number;
}

export interface MonthlyHeadcount {
  month: string;
  animais: number;
  lotes: number;
}

export interface PlanVsActual {
  month: string;
  meta: number;
  realizado: number;
}

export interface RetiroDistribution {
  nome: string;
  kg: number;
  fill: string;
}

export interface ChartDataResult {
  consumption: MonthlyConsumption[];
  headcount: MonthlyHeadcount[];
  planVsActual: PlanVsActual[];
  retiroDistribution: RetiroDistribution[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const COLORS = ['#4a7c3f', '#c4943a', '#a83a2a', '#6b5e4f', '#d4a84b', '#5c9a4a', '#d4cec2'];

function monthLabels(): string[] {
  const now = new Date();
  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }));
  }
  return months;
}

function monthKey(date: Date): string {
  return date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
}

export function useDistributionCharts(profile: Profile | null): ChartDataResult {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [distributions, setDistributions] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);

  const fetchData = async () => {
    if (!profile?.farm_id) { setLoading(false); return; }
    setLoading(true);
    setError(null);

    try {
      const currentYear = new Date().getFullYear();

      // 1. Lotes da fazenda (lot_id → pasture_id)
      const { data: lotes, error: lotErr } = await supabase
        .from('lots')
        .select('id, animal_count, pasture_id')
        .eq('farm_id', profile.farm_id);

      if (lotErr) throw new Error(`Lotes: ${lotErr.message}`);

      // 2. Retiros da fazenda (retiro_id → name)
      const { data: ret, error: retErr } = await supabase
        .from('retiros')
        .select('id, name')
        .eq('farm_id', profile.farm_id);

      if (retErr) throw new Error(`Retiros: ${retErr.message}`);

      // 3. Pastures dos retiros (pasture_id → retiro_id)
      const retiroIds = ret?.map((r) => r.id) || [];
      let allPastures: any[] = [];
      if (retiroIds.length > 0) {
        const { data: past, error: pastErr } = await supabase
          .from('pastures')
          .select('id, name, retiro_id')
          .in('retiro_id', retiroIds);

        if (pastErr) throw new Error(`Pastures: ${pastErr.message}`);
        allPastures = past || [];
      }

      // 4. Distributions for lots of this farm
      const lotIds = lotes?.map((l) => l.id) || [];
      let allDists: any[] = [];
      if (lotIds.length > 0) {
        const { data: dists, error: distErr } = await supabase
          .from('distributions')
          .select('id, lot_id, amount_delivered_kg, delivery_date')
          .in('lot_id', lotIds)
          .gte('delivery_date', `${currentYear - 1}-01-01`)
          .order('delivery_date', { ascending: true });

        if (distErr) throw new Error(`Distributions: ${distErr.message}`);
        allDists = dists || [];
      }

      // Build maps
      const retiroMap = new Map<string, string>();
      ret?.forEach((r) => retiroMap.set(r.id, r.name));

      const pastureRetiroMap = new Map<string, string>();
      allPastures.forEach((p) => {
        if (retiroMap.has(p.retiro_id)) pastureRetiroMap.set(p.id, retiroMap.get(p.retiro_id)!);
      });

      const lotMap = new Map<string, any>();
      lotes?.forEach((l) => lotMap.set(l.id, l));

      // Enrich distributions
      const enriched = allDists.map((d) => {
        const lot = lotMap.get(d.lot_id);
        return {
          ...d,
          retiro_nome: lot ? (pastureRetiroMap.get(lot.pasture_id) || 'Desconhecido') : 'Desconhecido',
        };
      });

      setDistributions(enriched);
      setLots(lotes || []);
    } catch (e: any) {
      console.error('useDistributionCharts:', e.message);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [profile?.farm_id]);

  const chartData = useMemo(() => {
    const months = monthLabels();
    const bagWeight = 30; // default

    // Consumo mensal
    const cMap = new Map<string, { kg: number; bags: number }>();
    months.forEach((m) => cMap.set(m, { kg: 0, bags: 0 }));

    distributions.forEach((d) => {
      if (!d.delivery_date) return;
      const key = monthKey(new Date(d.delivery_date));
      const kg = d.amount_delivered_kg || 0;
      const bags = Math.round(kg / bagWeight);
      const existing = cMap.get(key);
      if (existing) cMap.set(key, { kg: existing.kg + kg, bags: existing.bags + bags });
    });

    const consumption: MonthlyConsumption[] = months.map((m) => ({
      month: m,
      ...(cMap.get(m) || { kg: 0, bags: 0 }),
    }));

    // Headcount
    const totalAnimais = lots.reduce((sum, l) => sum + (l.animal_count || 0), 0);
    const headcount: MonthlyHeadcount[] = months.map((m) => ({
      month: m,
      animais: totalAnimais,
      lotes: lots.length,
    }));

    // Meta vs Realizado
    const dailyTargetKg = totalAnimais * 0.25;
    const planVsActual: PlanVsActual[] = months.map((m) => {
      const actual = cMap.get(m)?.kg || 0;
      const [yStr, mStr] = m.split(' de ');
      const abbrs: Record<string, number> = {
        jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6,
        jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12,
      };
      const monthNum = abbrs[mStr?.toLowerCase()] || 1;
      const yearNum = 2000 + parseInt(yStr || '25');
      const days = new Date(yearNum, monthNum, 0).getDate();
      const planKg = dailyTargetKg * days;
      return {
        month: m,
        meta: Math.round(planKg / bagWeight),
        realizado: Math.round(actual / bagWeight),
      };
    });

    // Distribuição por retiro
    const retiroKgMap = new Map<string, number>();
    distributions.forEach((d) => {
      const nome = d.retiro_nome || 'Desconhecido';
      retiroKgMap.set(nome, (retiroKgMap.get(nome) || 0) + (d.amount_delivered_kg || 0));
    });

    const retiroDistribution: RetiroDistribution[] = Array.from(retiroKgMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([nome, kg], idx) => ({ nome, kg, fill: COLORS[idx % COLORS.length] }));

    return { consumption, headcount, planVsActual, retiroDistribution };
  }, [distributions, lots]);

  return {
    ...chartData,
    loading,
    error,
    refresh: fetchData,
  };
}
