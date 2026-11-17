/**
 * Distingue falha de conexão (vale enfileirar e tentar de novo) de recusa do
 * servidor (regra de negócio, permissão, dado inválido: tentar de novo não muda).
 */
export function ehErroDeRede(erro: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (!erro) return false;

  const e = erro as { message?: unknown; code?: unknown; name?: unknown; status?: unknown };
  const mensagem = typeof e.message === 'string' ? e.message : String(erro);

  // Erro do PostgREST/Postgres tem código (ex.: 23505, 42501, PGRST116): o servidor respondeu.
  const codigo = typeof e.code === 'string' ? e.code : '';
  if (codigo && !/^(ECONN|ETIMEDOUT|ENOTFOUND)/i.test(codigo)) return false;

  if (e.name === 'AbortError' || e.name === 'TimeoutError') return true;
  if (typeof e.status === 'number' && (e.status === 0 || e.status >= 500)) return true;

  return /failed to fetch|fetch failed|networkerror|network request failed|load failed|timeout|timed out|econnrefused|err_internet_disconnected/i.test(
    mensagem,
  );
}
