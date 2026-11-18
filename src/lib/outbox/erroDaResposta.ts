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

/**
 * `23505` causado pela coluna `idempotency_key` (constraints `*_idempotency_key_key`):
 * o mesmo item já foi gravado por um envio anterior cuja resposta se perdeu.
 * Só nesse caso o reenvio pode tratar como "já aplicado". Um 23505 de OUTRA
 * restrição (ex.: `lots_um_ativo_por_pasto`) é conflito real e continua erro.
 *
 * Observação: as RPCs registrar_morte/registrar_nascimento/criar_batida já
 * capturam `unique_violation` da chave e respondem `IDEMPOTENT`; isto cobre a
 * corrida em que o erro cru ainda chega ao cliente.
 */
export function ehDuplicidadeDeIdempotencia(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { code?: unknown; message?: unknown; details?: unknown };
  if (e.code !== '23505') return false;
  const texto = `${typeof e.message === 'string' ? e.message : ''} ${typeof e.details === 'string' ? e.details : ''}`;
  return /idempotency_key/i.test(texto);
}

/**
 * `23505` da chave primária (`*_pkey` ou detalhe `Key (id)=`): a linha com este
 * id já existe, ou seja, o envio anterior chegou. Outra restrição única (ex.:
 * nome repetido na fazenda) é conflito real e NÃO conta como "já aplicado".
 */
export function ehDuplicidadeDeChavePrimaria(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { code?: unknown; message?: unknown; details?: unknown };
  if (e.code !== '23505') return false;
  const texto = `${typeof e.message === 'string' ? e.message : ''} ${typeof e.details === 'string' ? e.details : ''}`;
  return /_pkey\b/i.test(texto) || /Key \(id\)=/i.test(texto);
}
