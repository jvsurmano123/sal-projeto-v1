import type { DistributionLog, Farm } from '@/types';

/** Peso do saco usado só quando a fazenda não informou o dela. */
export const PESO_SACO_PADRAO_KG = 30;

/** Peso do saco da fazenda (kg); sem peso válido, o padrão. */
export function pesoDoSacoDaFazenda(farm: Pick<Farm, 'bag_weight_kg'> | null | undefined): number {
  const peso = Number(farm?.bag_weight_kg);
  return peso > 0 ? peso : PESO_SACO_PADRAO_KG;
}

/**
 * ÚNICA definição de "sacos por entrega" (tela, card, tabela, KPI, PDF, Excel e Dashboard):
 * os sacos GRAVADOS (cocho + reservatório). Só para registro antigo sem sacos gravados,
 * estima pelos kg e o peso do saco da fazenda.
 * (O total em kg deve sempre somar `amount_delivered_kg` — o peso do saco da
 * fazenda pode ter mudado depois da entrega.)
 */
export function sacosDaEntrega(
  d: {
    amount_delivered_kg?: number | null;
    cocho_bags_added?: number | null;
    reservoir_bags_added?: number | null;
  },
  pesoSacoKg: number,
): number {
  if (d.cocho_bags_added != null || d.reservoir_bags_added != null) {
    return (d.cocho_bags_added || 0) + (d.reservoir_bags_added || 0);
  }
  const peso = pesoSacoKg > 0 ? pesoSacoKg : PESO_SACO_PADRAO_KG;
  return Math.round((Number(d.amount_delivered_kg) || 0) / peso);
}

/** Kg gravados nas entregas. */
export function totalKgEntregue(registros: ReadonlyArray<Pick<DistributionLog, 'amount_delivered_kg'>>): number {
  return registros.reduce((acc, r) => acc + (Number(r.amount_delivered_kg) || 0), 0);
}
