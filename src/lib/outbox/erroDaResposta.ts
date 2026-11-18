/**
 * O `PostgrestError` do postgrest-js só tem `message/details/hint/code`: o
 * status HTTP vem na RESPOSTA (`{ data, error, status }`), não no erro. Sem
 * anexá-lo, as regras por status da classificação seriam código morto.
 *
 * Uso nos executores: `if (error) throw erroDaResposta(error, status);`
 */
export function erroDaResposta(error: unknown, status?: number): unknown {
  // status 0/ausente = falha de rede/fetch: devolve o erro original intacto
  // (continua sendo classificado como sem-rede pelo núcleo).
  if (typeof status !== 'number' || !(status > 0)) return error;
  if (!error || typeof error !== 'object') return error;
  const e = error as { status?: unknown; message?: unknown; code?: unknown; details?: unknown; hint?: unknown };
  if (typeof e.status === 'number') return error;
  const copia = Object.assign(new Error(typeof e.message === 'string' && e.message ? e.message : 'Erro no servidor'), {
    code: e.code,
    details: e.details,
    hint: e.hint,
    status,
  });
  if (error instanceof Error) copia.name = error.name;
  return copia;
}
