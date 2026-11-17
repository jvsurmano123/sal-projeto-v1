import type { DistributionLog } from '@/types';

/**
 * Sacos de uma distribuição: os GRAVADOS (cocho + reservatório). Só para
 * registro antigo sem sacos gravados, estima pelos kg e o peso do saco.
 * (O total em kg deve sempre somar `amount_delivered_kg` — o peso do saco da
 * fazenda pode ter mudado depois da entrega.)
 */
export function sacosDaEntrega(
  d: Pick<DistributionLog, 'amount_delivered_kg' | 'cocho_bags_added' | 'reservoir_bags_added'>,
  pesoSacoKg: number,
): number {
  if (d.cocho_bags_added != null || d.reservoir_bags_added != null) {
    return (d.cocho_bags_added || 0) + (d.reservoir_bags_added || 0);
  }
  return pesoSacoKg > 0 ? Math.round((Number(d.amount_delivered_kg) || 0) / pesoSacoKg) : 0;
}

/** Kg gravados nas entregas. */
export function totalKgEntregue(registros: ReadonlyArray<Pick<DistributionLog, 'amount_delivered_kg'>>): number {
  return registros.reduce((acc, r) => acc + (Number(r.amount_delivered_kg) || 0), 0);
}
