/**
 * Desvio de ração por lote (PDF de desvios e aba DESVIOS do Excel) — UMA implementação.
 *
 * O animal-dia vem da reconstrução única do rebanho (`@/entities/lots/efetivoDoRebanho`),
 * que desfaz transferências, arquivamento, mortes e nascimentos; é a mesma do Dashboard.
 */
import { diasAnimalNoPeriodo, type FontesDeMovimento } from '@/entities/lots/efetivoDoRebanho';
import type { DistributionLog, Lot, Pasture, Retiro, Supplement } from '@/types';
import { diaLocalDe, lerDiaLocal } from '@/features/herd/utils/dataLocal';

export interface LinhaDeDesvio {
  lot: Lot;
  retiro: Retiro;
  pasture: Pasture | undefined;
  /** g/cab/dia esperados (meta). */
  esperadoG: number;
  /** g/cab/dia realizados no período. */
  realizadoG: number;
  /** Σ cabeças × dias do período. */
  diasAnimal: number;
  /** kg esperados no período (meta por cabeça × animal-dia). */
  esperadoKg: number;
  entregueKg: number;
  /** (realizado − esperado) / esperado, como fração (0,06 = +6%). */
  desvio: number;
  /** Dias do lote dentro do período (do início ou da criação, o que for mais tarde). */
  diasNoPeriodo: number;
}

/** Meta em g/cab/dia do lote (suplemento, ou o consumo semanal fixo do lote). 0 = sem meta. */
export function metaGPorCabecaDia(lot: Lot, supplements: ReadonlyArray<Supplement>): number {
  if (lot.supplement_id) return supplements.find((s) => s.id === lot.supplement_id)?.consumption_g_day || 0;
  if (lot.weekly_consumption_kg) return ((lot.weekly_consumption_kg / 7) * 1000) / (lot.animal_count || 1);
  return 0;
}

/** A entrega caiu (no dia LOCAL) entre `inicio` e `fim`, inclusive? */
function noPeriodo(deliveryDate: string, inicio: string, fim: string): boolean {
  const dia = diaLocalDe(deliveryDate);
  return dia !== null && dia >= inicio && dia <= fim;
}

export function desviosPorLote(dados: {
  lots: ReadonlyArray<Lot>;
  supplements: ReadonlyArray<Supplement>;
  pastures: ReadonlyArray<Pasture>;
  retiros: ReadonlyArray<Retiro>;
  records: ReadonlyArray<Pick<DistributionLog, 'lot_id' | 'delivery_date' | 'amount_delivered_kg'>>;
  fontes: FontesDeMovimento;
  /** AAAA-MM-DD */
  inicio: string;
  /** AAAA-MM-DD */
  fim: string;
}): LinhaDeDesvio[] {
  const inicio = lerDiaLocal(dados.inicio)!;
  const fim = new Date(`${dados.fim}T23:59:59`);
  const linhas: LinhaDeDesvio[] = [];

  for (const lot of dados.lots) {
    const esperadoG = metaGPorCabecaDia(lot, dados.supplements);
    if (!esperadoG) continue;

    const diasAnimal = diasAnimalNoPeriodo(lot, dados.fontes, inicio, fim);
    if (diasAnimal <= 0) continue;

    const entregueKg = dados.records
      .filter((r) => r.lot_id === lot.id && noPeriodo(r.delivery_date, dados.inicio, dados.fim))
      .reduce((soma, r) => soma + (Number(r.amount_delivered_kg) || 0), 0);
    const realizadoG = (entregueKg * 1000) / diasAnimal;

    const pasture = dados.pastures.find((p) => p.id === lot.pasture_id);
    const retiro = dados.retiros.find((r) => r.id === pasture?.retiro_id);
    if (!retiro) continue;

    const criado = new Date(lot.created_at || '1970-01-01T00:00:00');
    const inicioDoLote = criado > inicio ? criado : inicio;
    const diasNoPeriodo = Math.max(1, Math.ceil((fim.getTime() - inicioDoLote.getTime()) / 86_400_000));

    linhas.push({
      lot, retiro, pasture,
      esperadoG, realizadoG, diasAnimal,
      esperadoKg: (esperadoG * diasAnimal) / 1000,
      entregueKg,
      desvio: (realizadoG - esperadoG) / esperadoG,
      diasNoPeriodo,
    });
  }
  return linhas;
}
