/**
 * Meta de suplemento do período (PDF de auditoria, PDF de desvios, Excel) — UMA conta.
 *
 * Meta = Σ (g/cab/dia do suplemento × animal-dias) ÷ 1000, com o rebanho DA ÉPOCA: a mesma
 * reconstrução dia a dia do Dashboard (`@/entities/lots/efetivoDoRebanho`: transferências,
 * arquivamento, mortes e nascimentos). Por isso:
 *   - lote criado depois do período, ou arquivado antes dele, tem zero animal-dia e NÃO soma meta;
 *   - lote arquivado durante o período soma só até o arquivamento;
 *   - o rebanho de hoje nunca entra na conta.
 * Consumo semanal fixo do lote (`weekly_consumption_kg`, campo legado sem suplemento) vale
 * como kg fixo por dia com animais (semanal ÷ 7): não é escalado pelas cabeças de hoje.
 */
import { efetivoPorDia, movimentosReversosDoLote, type FontesDeMovimento } from '@/entities/lots/efetivoDoRebanho';
import { diaLocal, lerDiaLocal } from '@/features/herd/utils/dataLocal';
import type { Lot, Supplement } from '@/types';

export interface MetaDoLote {
  /** kg de meta por dia local (AAAA-MM-DD); só dias com animais. */
  porDia: Map<string, number>;
  totalKg: number;
  /** Σ cabeças × dias do período (0 = o lote não existia/estava vazio no período). */
  diasAnimal: number;
}

/** Meta do lote entre `inicio` e `fim` (AAAA-MM-DD, inclusive). Sem meta → total 0. */
export function metaDoLote(
  lote: Lot,
  supplements: ReadonlyArray<Supplement>,
  fontes: FontesDeMovimento,
  inicio: string,
  fim: string,
): MetaDoLote {
  const porDia = new Map<string, number>();
  const ini = lerDiaLocal(inicio);
  const fimData = lerDiaLocal(fim);
  let diasAnimal = 0;
  if (!ini || !fimData) return { porDia, totalKg: 0, diasAnimal };
  fimData.setHours(23, 59, 59, 999);

  const metaG = lote.supplement_id ? supplements.find((s) => s.id === lote.supplement_id)?.consumption_g_day || 0 : 0;
  const fixoKgDia = !lote.supplement_id && lote.weekly_consumption_kg ? lote.weekly_consumption_kg / 7 : 0;

  const dias = efetivoPorDia(lote, movimentosReversosDoLote(lote, fontes), ini, fimData);
  let totalKg = 0;
  for (const { dia, efetivo } of dias) {
    diasAnimal += efetivo;
    if (efetivo <= 0) continue;
    const kg = metaG ? (metaG * efetivo) / 1000 : fixoKgDia;
    if (kg > 0) {
      porDia.set(diaLocal(dia), kg);
      totalKg += kg;
    }
  }
  return { porDia, totalKg, diasAnimal };
}

/** Meta de vários lotes (ex.: os do retiro filtrado), somada dia a dia. */
export function metaDoPeriodo(dados: {
  lots: ReadonlyArray<Lot>;
  supplements: ReadonlyArray<Supplement>;
  fontes: FontesDeMovimento;
  inicio: string;
  fim: string;
}): { porDia: Map<string, number>; totalKg: number } {
  const porDia = new Map<string, number>();
  let totalKg = 0;
  for (const lote of dados.lots) {
    const m = metaDoLote(lote, dados.supplements, dados.fontes, dados.inicio, dados.fim);
    for (const [dia, kg] of m.porDia) porDia.set(dia, (porDia.get(dia) ?? 0) + kg);
    totalKg += m.totalKg;
  }
  return { porDia, totalKg };
}

/** Meta (kg) dos dias de `inicio` a `fim`, inclusive. */
export function metaKgNosDias(porDia: ReadonlyMap<string, number>, inicio: string, fim: string): number {
  let soma = 0;
  for (const [dia, kg] of porDia) if (dia >= inicio && dia <= fim) soma += kg;
  return soma;
}
