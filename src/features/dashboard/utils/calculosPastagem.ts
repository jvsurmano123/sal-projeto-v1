/**
 * Cálculos da tela de Analytics de Pastagens.
 * AEE (área efetivamente empastada, %) não informada fica FORA das contas —
 * antes contava como 0% e derrubava a eficiência.
 */

interface PastoComAEE {
  total_area_ha?: number | null;
  effective_area_pct?: number | null;
}

/** Faixas sem sobreposição: [0,25), [25,50), [50,75), [75,100]. */
export const FAIXAS_AEE = [
  { l: '0–25%', min: 0, max: 25 },
  { l: '25–50%', min: 25, max: 50 },
  { l: '50–75%', min: 50, max: 75 },
  { l: '75–100%', min: 75, max: 100 },
] as const;

export function distribuicaoAEE(pastos: readonly PastoComAEE[]): { name: string; value: number }[] {
  const comAEE = pastos.filter((p) => p.effective_area_pct != null);
  return FAIXAS_AEE.map((faixa, i) => {
    const ultima = i === FAIXAS_AEE.length - 1;
    return {
      name: faixa.l,
      value: comAEE.filter((p) => {
        const v = p.effective_area_pct as number;
        return v >= faixa.min && (ultima ? v <= faixa.max : v < faixa.max);
      }).length,
    };
  });
}

/** Área total e efetiva só dos pastos com AEE informada (para a eficiência não cair com dado faltante). */
export function eficienciaDeArea(pastos: readonly PastoComAEE[]): { totalArea: number; effectiveArea: number } {
  let totalArea = 0;
  let effectiveArea = 0;
  for (const p of pastos) {
    if (p.effective_area_pct == null) continue;
    const area = p.total_area_ha || 0;
    totalArea += area;
    effectiveArea += (area * p.effective_area_pct) / 100;
  }
  return { totalArea, effectiveArea };
}
