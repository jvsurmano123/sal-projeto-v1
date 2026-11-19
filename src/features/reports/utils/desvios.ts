/**
 * Desvio de ração por lote (PDF de desvios e aba DESVIOS do Excel) — UMA implementação.
 *
 * O animal-dia vem da reconstrução única do rebanho (`@/entities/lots/efetivoDoRebanho`),
 * que desfaz transferências, arquivamento, mortes e nascimentos; é a mesma do Dashboard.
 */
import type { FontesDeMovimento } from '@/entities/lots/efetivoDoRebanho';
import type { DistributionLog, Lot, Pasture, Retiro, Supplement } from '@/types';
import { lerDiaLocal } from '@/features/herd/utils/dataLocal';
import { entregaNoPeriodo } from './periodo';
import { metaDoLote } from './metaDoPeriodo';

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
    // Meta e animal-dia pela mesma conta do PDF de auditoria (rebanho da época; ver metaDoPeriodo.ts)
    const meta = metaDoLote(lot, dados.supplements, dados.fontes, dados.inicio, dados.fim);
    if (meta.totalKg <= 0 || meta.diasAnimal <= 0) continue;
    const diasAnimal = meta.diasAnimal;
    const esperadoG = (meta.totalKg * 1000) / diasAnimal;

    const entregueKg = dados.records
      .filter((r) => r.lot_id === lot.id && entregaNoPeriodo(r.delivery_date, dados.inicio, dados.fim))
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
      esperadoKg: meta.totalKg,
      entregueKg,
      desvio: (realizadoG - esperadoG) / esperadoG,
      diasNoPeriodo,
    });
  }
  return linhas;
}
