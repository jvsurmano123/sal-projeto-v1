import type { ConfinementData, ReplacementData } from '@/types';

export function weightedAverage(values: { value: number; weight: number }[]): number {
  const totalWeight = values.reduce((s, v) => s + v.weight, 0);
  if (totalWeight === 0) return 0;
  return values.reduce((s, v) => s + v.value * v.weight, 0) / totalWeight;
}

export function sumBy<T>(items: T[], key: (item: T) => number): number {
  return items.reduce((s, item) => s + key(item), 0);
}

export interface MergedConfinementRow {
  period: string;
  year: number;
  month: number;
  num_animals: number;
  gmd: number;
  gdc: number;
  carcass_yield_percentage: number;
  feed_conversion: number;
  feed_efficiency: number;
  carcass_weight: number;
  carcass_weight_kg: number;
  avg_consumption_days: number;
  avg_entry_weight_kg: number;
  exit_weight_kg: number;
  ms_consumption_percentage: number;
  nutrition_cost: number;
  operational_cost: number;
  daily_cost: number;
  total_avg_cost: number;
  avg_sale_price_arroba: number;
  avg_sale_price_head: number;
  cost_arroba_produced: number;
  profit: number;
}

const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function periodLabel(year: number, month: number): string {
  return `${MONTH_LABELS[month - 1]}/${String(year).slice(-2)}`;
}

export function mergeConfinementRowsByPeriod(rows: ConfinementData[]): MergedConfinementRow[] {
  if (!rows.length) return [];

  const grouped = new Map<string, ConfinementData[]>();

  for (const row of rows) {
    const key = `${row.year}-${row.month}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(row);
  }

  const num = (v: unknown) => { const x = parseFloat(String(v ?? '0')); return Number.isFinite(x) ? x : 0; };

  const merged: MergedConfinementRow[] = [];

  for (const [, group] of grouped) {
    const first = group[0];
    const totalAnimals = group.reduce((s, r) => s + (r.num_animals || 0), 0);
    const wavg = (getter: (r: ConfinementData) => number) =>
      totalAnimals > 0
        ? group.reduce((s, r) => s + getter(r) * (r.num_animals || 0), 0) / totalAnimals
        : 0;

    const cw = wavg((r) => num(r.carcass_weight));

    merged.push({
      period: periodLabel(first.year, first.month),
      year: first.year,
      month: first.month,
      num_animals: totalAnimals,
      gmd: wavg((r) => num(r.gmd)),
      gdc: wavg((r) => num(r.gdc)),
      carcass_yield_percentage: wavg((r) => num(r.carcass_yield_percentage)),
      feed_conversion: wavg((r) => num(r.feed_conversion)),
      feed_efficiency: wavg((r) => num(r.feed_efficiency)),
      carcass_weight: cw,
      carcass_weight_kg: cw * 15,
      avg_consumption_days: wavg((r) => num(r.avg_consumption_days)),
      avg_entry_weight_kg: wavg((r) => num(r.avg_entry_weight_kg)),
      exit_weight_kg: wavg((r) => num(r.exit_weight_kg)),
      ms_consumption_percentage: wavg((r) => num(r.ms_consumption_percentage)),
      nutrition_cost: wavg((r) => num(r.nutrition_cost)),
      operational_cost: wavg((r) => num(r.operational_cost)),
      daily_cost: wavg((r) => num(r.daily_cost)),
      total_avg_cost: wavg((r) => num(r.total_avg_cost)),
      avg_sale_price_arroba: wavg((r) => num(r.avg_sale_price_arroba)),
      avg_sale_price_head: wavg((r) => num(r.avg_sale_price_head)),
      cost_arroba_produced: wavg((r) => num(r.cost_arroba_produced)),
      profit: wavg((r) => num(r.profit)),
    });
  }

  return merged.sort((a, b) => a.year - b.year || a.month - b.month);
}

export interface MergedReplacementRow {
  period: string;
  year: number;
  month: number;
  num_animals: number;
  avg_weight_kg: number;
  avg_price_arroba: number;
  price_per_kg: number;
  freight_cost: number;
  commission_cost: number;
  pricePerHead: number;
  totalPrice: number;
}

export function mergeReplacementRowsByPeriod(rows: ReplacementData[]): MergedReplacementRow[] {
  if (!rows.length) return [];

  const grouped = new Map<string, ReplacementData[]>();

  for (const row of rows) {
    const key = `${row.year}-${row.month}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(row);
  }

  const num = (v: unknown) => { const x = parseFloat(String(v ?? '0')); return Number.isFinite(x) ? x : 0; };

  const merged: MergedReplacementRow[] = [];

  for (const [, group] of grouped) {
    const first = group[0];
    const totalAnimals = group.reduce((s, r) => s + (r.num_animals || 0), 0);
    const wavg = (getter: (r: ReplacementData) => number) =>
      totalAnimals > 0
        ? group.reduce((s, r) => s + getter(r) * (r.num_animals || 0), 0) / totalAnimals
        : 0;

    const freight = group.reduce((s, r) => s + num(r.freight_cost), 0);
    const commission = group.reduce((s, r) => s + num(r.commission_cost), 0);
    const avgWeight = wavg((r) => num(r.avg_weight_kg));
    const priceKg = wavg((r) => num(r.price_per_kg));
    const avgPriceArroba = wavg((r) => num(r.avg_price_arroba));
    const totalPrice = totalAnimals > 0 ? totalAnimals * avgWeight * priceKg + freight + commission : 0;

    merged.push({
      period: periodLabel(first.year, first.month),
      year: first.year,
      month: first.month,
      num_animals: totalAnimals,
      avg_weight_kg: avgWeight,
      avg_price_arroba: avgPriceArroba,
      price_per_kg: priceKg,
      freight_cost: freight,
      commission_cost: commission,
      pricePerHead: totalAnimals > 0 ? totalPrice / totalAnimals : 0,
      totalPrice,
    });
  }

  return merged.sort((a, b) => a.year - b.year || a.month - b.month);
}
