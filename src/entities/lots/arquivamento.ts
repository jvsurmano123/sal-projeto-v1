/**
 * Arquivamento de lotes (ver docs/adr/0001-arquivar-lotes-em-vez-de-apagar.md).
 *
 * Um lote com histórico (distribuições, mortes ou nascimentos) não é apagado:
 * ele é arquivado. O lote arquivado some das telas do dia a dia (rebanho,
 * campo, pastos, transferência, suplementos), mas continua no banco para que
 * relatórios e históricos sigam mostrando o que aconteceu com ele.
 *
 * Regra de uso:
 *  - telas operacionais → `lotesAtivos(lotes)`
 *  - telas de histórico/relatórios → a lista completa, sem filtro
 */

interface ComArquivamento {
  arquivado_em?: string | null;
}

export function isLoteArquivado(lote: ComArquivamento | null | undefined): boolean {
  return !!lote?.arquivado_em;
}

/** Lotes que aparecem nas telas operacionais. */
export function lotesAtivos<T extends ComArquivamento>(lotes: readonly T[] | null | undefined): T[] {
  return (lotes ?? []).filter((lote) => !isLoteArquivado(lote));
}

/** Lotes arquivados, do mais recente para o mais antigo. */
export function lotesArquivados<T extends ComArquivamento>(lotes: readonly T[] | null | undefined): T[] {
  return (lotes ?? [])
    .filter(isLoteArquivado)
    .sort((a, b) => (b.arquivado_em ?? '').localeCompare(a.arquivado_em ?? ''));
}
