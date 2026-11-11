/**
 * Arquivamento de lotes (ver docs/adr/0001-arquivar-lotes-em-vez-de-apagar.md
 * e docs/adr/0003-arquivar-lote-com-animais.md).
 *
 * Um lote com histórico (distribuições, mortes ou nascimentos) ou com animais
 * não é apagado: ele é arquivado. O lote arquivado some das telas do dia a dia
 * (rebanho, campo, pastos, transferência, suplementos), mas continua no banco
 * para que relatórios e históricos sigam mostrando o que aconteceu com ele.
 *
 * Ao arquivar um lote com animais, o banco zera `animal_count` e guarda o
 * número em `animais_ao_arquivar`. Lote arquivado sempre tem `animal_count = 0`.
 *
 * Regra de uso:
 *  - telas operacionais → `lotesAtivos(lotes)`
 *  - telas de histórico/relatórios → a lista completa, sem filtro, e a
 *    reconstrução diária de rebanho passa por `comSaidaDoArquivamento`
 */

interface ComArquivamento {
  arquivado_em?: string | null;
}

interface ComContagem extends ComArquivamento {
  animais_ao_arquivar?: number | null;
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

/** Animais que o lote tinha quando foi arquivado (0 para lote ativo). */
export function animaisAoArquivar(lote: ComContagem | null | undefined): number {
  if (!isLoteArquivado(lote)) return 0;
  return Math.max(0, lote?.animais_ao_arquivar ?? 0);
}

/** Movimento no formato que a reconstrução diária de rebanho percorre (o de `transferencias`). */
export interface MovimentoDeRebanho {
  pasture_origem_id: string | null;
  quantidade_total: number;
  destinos?: ReadonlyArray<{ pasture_destino_id: string; quantidade: number }> | null;
  created_at: string;
}

interface LoteReconstruivel extends ComContagem {
  pasture_id: string | null;
}

/**
 * Ajusta, para um lote arquivado, as transferências do pasto dele (mais recente
 * primeiro) que a reconstrução diária de rebanho percorre de trás para frente,
 * partindo de `animal_count`.
 *
 * O arquivamento zera `animal_count`. Para a reconstrução enxergar os animais
 * de antes, o arquivamento entra como uma saída do pasto do lote, na data em
 * que ele foi arquivado, com os `animais_ao_arquivar`. Transferências do pasto
 * a partir dessa data são de outros lotes e ficam de fora.
 * Lote ativo volta com a mesma lista.
 */
export function comSaidaDoArquivamento<T extends MovimentoDeRebanho>(
  lote: LoteReconstruivel,
  movimentos: readonly T[],
): Array<T | MovimentoDeRebanho> {
  if (!isLoteArquivado(lote)) return [...movimentos];

  const arquivadoEm = lote.arquivado_em as string;
  const instante = new Date(arquivadoEm).getTime();
  const anteriores = movimentos.filter((m) => new Date(m.created_at).getTime() < instante);

  const animais = animaisAoArquivar(lote);
  if (animais === 0) return anteriores;

  const saida: MovimentoDeRebanho = {
    pasture_origem_id: lote.pasture_id,
    quantidade_total: animais,
    destinos: [],
    created_at: arquivadoEm,
  };
  return [saida, ...anteriores];
}
