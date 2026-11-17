import type { ConfinementData, ReplacementData } from '@/types';

export function weightedAverage(values: { value: number; weight: number }[]): number {
  const totalWeight = values.reduce((s, v) => s + v.weight, 0);
  if (totalWeight === 0) return 0;
  return values.reduce((s, v) => s + v.value * v.weight, 0) / totalWeight;
}

export function sumBy<T>(items: T[], key: (item: T) => number): number {
  return items.reduce((s, item) => s + (key(item) || 0), 0);
}

/**
 * Número de um campo do banco/formulário. Vazio (null, undefined, '') ou
 * inválido vira `null` — NUNCA 0, para não puxar médias para baixo.
 */
export function numeroOuNulo(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const x = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(x) ? x : null;
}

/** Como `numeroOuNulo`, mas 0 ou negativo também conta como "não informado" (preço, peso). */
function positivoOuNulo(v: unknown): number | null {
  const x = numeroOuNulo(v);
  return x != null && x > 0 ? x : null;
}

/**
 * Média ponderada (peso = nº de animais) só entre os itens com valor preenchido.
 * Sem nenhum valor preenchido → `null` ("—" na tela), não 0.
 */
export function mediaPonderadaIgnorandoVazios<T>(
  itens: readonly T[],
  valor: (item: T) => number | null,
  peso: (item: T) => number,
): number | null {
  let soma = 0;
  let pesoTotal = 0;
  for (const item of itens) {
    const v = valor(item);
    const p = peso(item) || 0;
    if (v == null || p <= 0) continue;
    soma += v * p;
    pesoTotal += p;
  }
  return pesoTotal > 0 ? soma / pesoTotal : null;
}

export interface MergedConfinementRow {
  period: string;
  year: number;
  month: number;
  num_animals: number;
  gmd: number | null;
  gdc: number | null;
  carcass_yield_percentage: number | null;
  feed_conversion: number | null;
  feed_efficiency: number | null;
  carcass_weight: number | null;
  carcass_weight_kg: number | null;
  avg_consumption_days: number | null;
  avg_entry_weight_kg: number | null;
  exit_weight_kg: number | null;
  ms_consumption_percentage: number | null;
  nutrition_cost: number | null;
  operational_cost: number | null;
  daily_cost: number | null;
  total_avg_cost: number | null;
  avg_sale_price_arroba: number | null;
  avg_sale_price_head: number | null;
  cost_arroba_produced: number | null;
  profit: number | null;
}

const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function periodLabel(year: number, month: number): string {
  return `${MONTH_LABELS[month - 1]}/${String(year).slice(-2)}`;
}

function agruparPorPeriodo<T extends { year: number; month: number }>(rows: readonly T[]): T[][] {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const key = `${row.year}-${row.month}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(row);
  }
  return Array.from(grouped.values());
}

export function mergeConfinementRowsByPeriod(rows: ConfinementData[]): MergedConfinementRow[] {
  if (!rows.length) return [];

  const merged: MergedConfinementRow[] = [];

  for (const group of agruparPorPeriodo(rows)) {
    const first = group[0];
    const totalAnimals = group.reduce((s, r) => s + (Number(r.num_animals) || 0), 0);
    // Campo vazio num retiro não entra na média do período (antes contava como 0)
    const wavg = (campo: keyof ConfinementData) =>
      mediaPonderadaIgnorandoVazios(group, (r) => numeroOuNulo(r[campo]), (r) => Number(r.num_animals) || 0);

    const cw = wavg('carcass_weight');

    merged.push({
      period: periodLabel(first.year, first.month),
      year: first.year,
      month: first.month,
      num_animals: totalAnimals,
      gmd: wavg('gmd'),
      gdc: wavg('gdc'),
      carcass_yield_percentage: wavg('carcass_yield_percentage'),
      feed_conversion: wavg('feed_conversion'),
      feed_efficiency: wavg('feed_efficiency'),
      carcass_weight: cw,
      carcass_weight_kg: cw != null ? cw * 15 : null,
      avg_consumption_days: wavg('avg_consumption_days'),
      avg_entry_weight_kg: wavg('avg_entry_weight_kg'),
      exit_weight_kg: wavg('exit_weight_kg'),
      ms_consumption_percentage: wavg('ms_consumption_percentage'),
      nutrition_cost: wavg('nutrition_cost'),
      operational_cost: wavg('operational_cost'),
      daily_cost: wavg('daily_cost'),
      total_avg_cost: wavg('total_avg_cost'),
      avg_sale_price_arroba: wavg('avg_sale_price_arroba'),
      avg_sale_price_head: wavg('avg_sale_price_head'),
      cost_arroba_produced: wavg('cost_arroba_produced'),
      profit: wavg('profit'),
    });
  }

  return merged.sort((a, b) => a.year - b.year || a.month - b.month);
}

export interface MergedReplacementRow {
  period: string;
  year: number;
  month: number;
  num_animals: number;
  avg_weight_kg: number | null;
  avg_price_arroba: number | null;
  price_per_kg: number | null;
  freight_cost: number;
  commission_cost: number;
  /** Valor médio por cabeça: compra (média ponderada) + frete e comissão rateados. */
  pricePerHead: number | null;
  /** Valor total do período: Σ(animais × peso × R$/kg) de cada lançamento + frete + comissão. */
  totalPrice: number;
}

/** Valor de compra dos animais de um lançamento (animais × peso × R$/kg); null sem peso/preço. */
function valorDeCompra(r: ReplacementData): number | null {
  const n = Number(r.num_animals) || 0;
  const peso = positivoOuNulo(r.avg_weight_kg);
  const precoKg = positivoOuNulo(r.price_per_kg);
  if (n <= 0 || peso == null || precoKg == null) return null;
  return n * peso * precoKg;
}

/**
 * Preço médio de compra por animal, ponderado: Σ(animais × peso × R$/kg) ÷
 * Σ animais — só dos lançamentos com peso e preço. (Não é peso médio × preço
 * médio: o produto das médias erra quando os lotes têm pesos e preços diferentes.)
 */
export function precoMedioPorAnimal(rows: readonly ReplacementData[]): number | null {
  let valor = 0;
  let animais = 0;
  for (const r of rows) {
    const v = valorDeCompra(r);
    if (v == null) continue;
    valor += v;
    animais += Number(r.num_animals) || 0;
  }
  return animais > 0 ? valor / animais : null;
}

export function mergeReplacementRowsByPeriod(rows: ReplacementData[]): MergedReplacementRow[] {
  if (!rows.length) return [];

  const merged: MergedReplacementRow[] = [];

  for (const group of agruparPorPeriodo(rows)) {
    const first = group[0];
    const totalAnimals = group.reduce((s, r) => s + (Number(r.num_animals) || 0), 0);
    const animais = (r: ReplacementData) => Number(r.num_animals) || 0;

    const freight = group.reduce((s, r) => s + (numeroOuNulo(r.freight_cost) ?? 0), 0);
    const commission = group.reduce((s, r) => s + (numeroOuNulo(r.commission_cost) ?? 0), 0);
    const compra = group.reduce((s, r) => s + (valorDeCompra(r) ?? 0), 0);
    const compraPorCabeca = precoMedioPorAnimal(group);
    const totalPrice = compra + freight + commission;

    merged.push({
      period: periodLabel(first.year, first.month),
      year: first.year,
      month: first.month,
      num_animals: totalAnimals,
      avg_weight_kg: mediaPonderadaIgnorandoVazios(group, (r) => positivoOuNulo(r.avg_weight_kg), animais),
      avg_price_arroba: mediaPonderadaIgnorandoVazios(group, (r) => positivoOuNulo(r.avg_price_arroba), animais),
      price_per_kg: mediaPonderadaIgnorandoVazios(group, (r) => positivoOuNulo(r.price_per_kg), animais),
      freight_cost: freight,
      commission_cost: commission,
      pricePerHead: totalAnimals > 0 && (compraPorCabeca != null || freight + commission > 0)
        ? (compraPorCabeca ?? 0) + (freight + commission) / totalAnimals
        : null,
      totalPrice,
    });
  }

  return merged.sort((a, b) => a.year - b.year || a.month - b.month);
}
