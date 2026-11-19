/**
 * "Pastos atendidos": quantos PASTOS distintos receberam entrega no período.
 *
 * REGRA: conta pastos, não lotes. Um pasto acumula vários lotes ao longo do tempo (o lote
 * é arquivado e outro nasce no mesmo pasto): continua sendo um pasto só. Entrega de um lote
 * que ficou sem pasto (pasto excluído) NÃO entra na conta — o número nunca inventa um pasto.
 *
 * É a única definição: Histórico (tela), PDF de auditoria e Excel usam esta função.
 */
interface RegistroComPasto {
  lot_id?: string;
  pastureInfo?: { id: string } | null;
  lotInfo?: { pasture_id?: string | null } | null;
}

export function pastosAtendidos(registros: ReadonlyArray<RegistroComPasto>): number {
  const pastos = new Set<string>();
  for (const r of registros) {
    const id = r.pastureInfo?.id ?? r.lotInfo?.pasture_id;
    if (id) pastos.add(id);
  }
  return pastos.size;
}
