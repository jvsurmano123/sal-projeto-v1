/**
 * Lote provisório (issue #42): um nascimento lançado offline num pasto sem lote
 * cria só no aparelho o lote "Bezerros - <pasto>", com id local (não é uuid).
 * O servidor cria o lote de verdade ao receber e escolhe o próprio id.
 *
 * Esse lote pode aparecer em leituras e contagens, mas NUNCA em seletor que
 * alimente escrita (morte, abastecimento, transferência, editar/excluir lote):
 * o id local não existe no servidor e a RPC devolveria 22P02.
 */

export function isLoteProvisorio(lote: object | null | undefined): boolean {
  return (lote as { _provisorio?: boolean } | null | undefined)?._provisorio === true;
}

/** Lotes que podem ser alvo de uma escrita (sem os provisórios). */
export function lotesParaEscrita<T extends object>(lotes: readonly T[] | null | undefined): T[] {
  return (lotes ?? []).filter((lote) => !isLoteProvisorio(lote));
}

export const MENSAGEM_LOTE_PROVISORIO =
  'Este lote ainda está aguardando o envio do nascimento. Aguarde a sincronização para lançar nele.';
