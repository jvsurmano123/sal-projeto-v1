/**
 * Regra "um lote ativo por pasto" (docs/correcoes-revisao-geral/CONTRATO.md, seção 1).
 *
 * O banco garante, com o índice único parcial `lots_um_ativo_por_pasto`, que um
 * pasto tem no máximo um lote com `arquivado_em IS NULL`. No front, o "lote do
 * pasto" é sempre esse lote ativo — nunca o primeiro em ordem alfabética.
 */
import { isLoteArquivado } from './arquivamento';

interface LoteDePasto {
  id: string;
  pasture_id: string | null;
  arquivado_em?: string | null;
  animal_count?: number | null;
  created_at?: string | null;
}

/** Nome do índice único que garante um lote ativo por pasto. */
export const INDICE_UM_LOTE_ATIVO_POR_PASTO = 'lots_um_ativo_por_pasto';

/** Mensagem mostrada quando um insert/update esbarra no índice único. */
export const MENSAGEM_PASTO_OCUPADO =
  'Este pasto já tem um lote ativo. Transfira ou arquive o lote atual antes.';

/**
 * Desempate para dados antigos (antes do índice): fica o lote com mais animais
 * e, empatando, o mais recente. Com o índice no banco só existe um candidato.
 */
function preferido<T extends LoteDePasto>(a: T, b: T): T {
  const qa = a.animal_count ?? 0;
  const qb = b.animal_count ?? 0;
  if (qa !== qb) return qa > qb ? a : b;
  return (b.created_at ?? '') > (a.created_at ?? '') ? b : a;
}

/** O lote ativo (não arquivado) do pasto, ou `undefined` se o pasto está vazio. */
export function loteAtivoDoPasto<T extends LoteDePasto>(
  lotes: readonly T[] | null | undefined,
  pastureId: string | null | undefined,
): T | undefined {
  if (!pastureId) return undefined;
  let escolhido: T | undefined;
  for (const lote of lotes ?? []) {
    if (lote.pasture_id !== pastureId || isLoteArquivado(lote)) continue;
    escolhido = escolhido ? preferido(escolhido, lote) : lote;
  }
  return escolhido;
}

/** Mapa pasto → lote ativo, para listas (evita `find` dentro de `map`). */
export function mapaLoteAtivoPorPasto<T extends LoteDePasto>(
  lotes: readonly T[] | null | undefined,
): Map<string, T> {
  const mapa = new Map<string, T>();
  for (const lote of lotes ?? []) {
    if (!lote.pasture_id || isLoteArquivado(lote)) continue;
    const atual = mapa.get(lote.pasture_id);
    mapa.set(lote.pasture_id, atual ? preferido(atual, lote) : lote);
  }
  return mapa;
}

interface ErroComCodigo {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
}

function textoDoErro(erro: ErroComCodigo): string {
  return [erro.message, erro.details, erro.hint]
    .filter((v): v is string => typeof v === 'string')
    .join(' ');
}

/** O erro é a violação da regra "um lote ativo por pasto" (23505 no índice, ou PASTO_OCUPADO de RPC). */
export function ehErroPastoOcupado(erro: unknown): boolean {
  if (!erro || typeof erro !== 'object') return false;
  const e = erro as ErroComCodigo;
  const texto = textoDoErro(e);
  if (texto.includes(INDICE_UM_LOTE_ATIVO_POR_PASTO)) return true;
  if (e.code === 'PASTO_OCUPADO') return true;
  // 23505 sem nome de constraint identificável: no contexto de lote, a única
  // unicidade que o usuário alcança é a do pasto (a PK é gerada pelo app).
  return e.code === '23505' && !/_pkey\b/.test(texto);
}

/**
 * Traduz um erro de gravação de lote para uma mensagem em pt-BR.
 * A violação do índice `lots_um_ativo_por_pasto` (Postgres 23505) vira a
 * orientação de transferir/arquivar o lote atual.
 */
export function mensagemErroLote(
  erro: unknown,
  padrao = 'Não foi possível salvar o lote.',
): string {
  if (ehErroPastoOcupado(erro)) {
    const e = erro as ErroComCodigo;
    // PASTO_OCUPADO de RPC já traz a mensagem do banco em pt-BR
    if (e.code === 'PASTO_OCUPADO' && typeof e.message === 'string' && e.message) return e.message;
    return MENSAGEM_PASTO_OCUPADO;
  }
  if (erro instanceof Error && erro.message) return erro.message;
  if (erro && typeof erro === 'object') {
    const msg = (erro as ErroComCodigo).message;
    if (typeof msg === 'string' && msg) return msg;
  }
  if (typeof erro === 'string' && erro) return erro;
  return padrao;
}
