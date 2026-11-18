/**
 * Classificação dos erros de envio da outbox.
 *
 * Herdada de `classificarErroDeSync`/`extrairDadosDoErro`/`motivoAmigavel` do
 * antigo `SyncEngine` (já removido), acrescida das
 * classes de erro da outbox (`ErroSemSessao`, `ErroTemporario`, `ErroPermanente`).
 */
import { ErroPermanente, ErroSemSessao, ErroTemporario } from './erros';
import type { ClasseDeErro, ErroDoItem } from './tipos';

interface DadosDoErro {
  mensagem: string;
  codigo?: string;
  status?: number;
}

/** Extrai mensagem/código/status de Error, PostgrestError (objeto simples) ou string. */
export function extrairDadosDoErro(error: unknown): DadosDoErro {
  if (typeof error === 'string') return { mensagem: error };
  if (error && typeof error === 'object') {
    const e = error as { message?: unknown; code?: unknown; codigo?: unknown; status?: unknown };
    const mensagem =
      typeof e.message === 'string' && e.message
        ? e.message
        : error instanceof Error
          ? error.message
          : textoSeguro(error);
    const bruto = e.code ?? e.codigo;
    const codigo =
      typeof bruto === 'string' || typeof bruto === 'number' ? String(bruto) : undefined;
    const status = typeof e.status === 'number' ? e.status : undefined;
    return { mensagem, codigo, status };
  }
  return { mensagem: String(error) };
}

function textoSeguro(valor: unknown): string {
  try {
    return JSON.stringify(valor);
  } catch {
    return String(valor);
  }
}

const PADROES_SEM_SESSAO = [/sem sess[aã]o ativa/i, /jwt expired/i, /invalid jwt/i, /refresh token/i];
const CODIGOS_SEM_SESSAO = new Set(['PGRST301', 'PGRST302', 'PGRST303', 'NAO_AUTENTICADO']);
const PADROES_SEM_REDE = [
  /failed to fetch/i,
  /networkerror/i,
  /network request failed/i,
  /load failed/i,
  /fetch failed/i,
  /err_internet_disconnected/i,
  /err_network/i,
  // Fetch com timeout (`src/lib/rede.ts`) e abortos: o postgrest-js devolve
  // `"<name>: <message>"` na mensagem do erro.
  /timeouterror/i,
  /aborterror/i,
  /sem resposta/i,
  /signal is aborted/i,
];
/** Nomes de erro (DOMException/Error) que indicam falta de rede. */
const NOMES_SEM_REDE = new Set(['TimeoutError', 'AbortError', 'NetworkError']);

function nomeDoErro(error: unknown): string | undefined {
  if (error && typeof error === 'object' && typeof (error as { name?: unknown }).name === 'string') {
    return (error as { name: string }).name;
  }
  return undefined;
}
/** RLS/permissão: não adianta repetir, mas também não pode sumir sem aviso. */
const PADROES_PERMISSAO = [/row-level security/i, /permission denied/i, /insufficient_privilege/i];
const CODIGOS_PERMANENTES = new Set([
  '42501', // insufficient_privilege (RLS)
  '23502', // not_null_violation
  '23503', // foreign_key_violation
  '23514', // check_violation
  '22P02', // invalid_text_representation
  '22007', // invalid_datetime_format
  '22003', // numeric_value_out_of_range
  'PGRST204', // coluna inexistente
  'PGRST202', // função (RPC) não encontrada no schema cache (404)
  'PGRST205', // tabela não encontrada no schema cache (404)
  'PGRST102', // corpo da requisição inválido (400)
  '42883', // undefined_function
  '42P01', // undefined_table
  '3F000', // invalid_schema_name
  '23P01', // exclusion_violation
  // unique_violation (409): os executores que tratam "já aplicado" capturam
  // antes; o que chega aqui é conflito real e repetir não resolve.
  '23505',
]);
/**
 * SQLSTATEs de falha passageira. O PostgREST costuma devolvê-los com status 409
 * (serialização/deadlock) ou 5xx; precisam ser checados ANTES do status 409,
 * senão um conflito de transação que o reenvio resolve viraria "permanente".
 */
const CODIGOS_TEMPORARIOS = new Set([
  '40001', // serialization_failure
  '40P01', // deadlock_detected
  '55P03', // lock_not_available
  '57014', // query_canceled (statement timeout)
  '53300', // too_many_connections
  '57P03', // cannot_connect_now
  'CONFLITO_TENTE_NOVAMENTE',
]);
/** Status HTTP de recusa definitiva (anexado pelos executores via erroDaResposta). */
const STATUS_PERMANENTES = new Set([400, 403, 404, 409]);
/** Mesmos padrões "não adianta repetir" que os engines antigos usavam. */
const PADROES_NAO_RETRYAVEIS = [
  /^4\d\d$/,
  /violates foreign key/,
  /violates not-null/,
  /violates check constraint/,
  /validation.*fail/i,
  /não permitido/i,
  /já registrado/i,
];

function estaOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * Classifica um erro de sincronização (regra herdada do SyncEngine):
 * - `sem-sessao` / `sem-rede`: o item é adiado e a tentativa NÃO conta.
 * - `permanente`: vai para "Pendências com problema".
 * - `temporario`: conta tentativa e entra em backoff (com teto, sem congelar).
 */
export function classificarErroDeSync(
  error: unknown,
  padroesNaoRetryaveis: RegExp[] = [],
): ClasseDeErro {
  const { mensagem, codigo, status } = extrairDadosDoErro(error);

  if (
    status === 401 ||
    (codigo && CODIGOS_SEM_SESSAO.has(codigo)) ||
    PADROES_SEM_SESSAO.some((p) => p.test(mensagem))
  ) {
    return 'sem-sessao';
  }

  if (
    estaOffline() ||
    NOMES_SEM_REDE.has(nomeDoErro(error) ?? '') ||
    PADROES_SEM_REDE.some((p) => p.test(mensagem))
  ) {
    return 'sem-rede';
  }

  // Códigos temporários vencem o status (inclusive 409) e os permanentes.
  if (codigo && CODIGOS_TEMPORARIOS.has(codigo)) {
    return 'temporario';
  }

  if (status !== undefined && (status === 408 || status === 429 || status >= 500)) {
    return 'temporario';
  }

  if (
    (status !== undefined && STATUS_PERMANENTES.has(status)) ||
    (codigo && CODIGOS_PERMANENTES.has(codigo)) ||
    PADROES_PERMISSAO.some((p) => p.test(mensagem))
  ) {
    return 'permanente';
  }

  const alvos = [mensagem, codigo, status !== undefined ? String(status) : undefined].filter(
    (v): v is string => !!v,
  );
  if (padroesNaoRetryaveis.some((p) => alvos.some((alvo) => p.test(alvo)))) {
    return 'permanente';
  }

  return 'temporario';
}

/**
 * Classificação usada pela outbox: as classes de erro explícitas vencem;
 * o resto cai em `classificarErroDeSync` com os padrões "não retryáveis".
 */
export function classificarErroOutbox(erro: unknown): ClasseDeErro {
  if (erro instanceof ErroSemSessao) return 'sem-sessao';
  if (erro instanceof ErroTemporario) return 'temporario';
  if (erro instanceof ErroPermanente) return 'permanente';
  return classificarErroDeSync(erro, PADROES_NAO_RETRYAVEIS);
}

/** Traduz o erro para uma frase curta em pt-BR para a lista de pendências. */
export function motivoAmigavel(error: unknown): string {
  // A mensagem das RPCs (ErroPermanente/ErroTemporario) já vem em pt-BR.
  if (error instanceof ErroPermanente || error instanceof ErroTemporario) {
    return error.message || 'O servidor recusou o lançamento.';
  }
  if (error instanceof ErroSemSessao) {
    return 'Sem sessão ativa. Entre de novo no aplicativo para enviar.';
  }
  const { mensagem, codigo, status } = extrairDadosDoErro(error);
  if (codigo === '42501' || status === 403 || PADROES_PERMISSAO.some((p) => p.test(mensagem))) {
    return 'Sem permissão para gravar este registro. Confira se o usuário logado é quem fez o lançamento.';
  }
  if (codigo === '23505') {
    return 'Este registro já existe ou conflita com outro já gravado (valor duplicado).';
  }
  if (codigo === 'PGRST202' || codigo === '42883') {
    return 'O servidor não reconhece esta operação. O aplicativo e o banco podem estar em versões diferentes; atualize o aplicativo ou avise o suporte.';
  }
  if (codigo === 'PGRST205' || codigo === '42P01' || codigo === '3F000') {
    return 'O servidor não encontrou a tabela deste lançamento. O aplicativo e o banco podem estar em versões diferentes; avise o suporte.';
  }
  if (codigo === 'PGRST102') {
    return 'O servidor recusou o formato dos dados deste lançamento.';
  }
  if (codigo === '23P01') {
    return 'O banco recusou o registro por conflitar com outro já existente.';
  }
  if (codigo === '23503' || /foreign key/i.test(mensagem)) {
    return 'O registro aponta para um lote ou pasto que não existe mais.';
  }
  if (codigo === '23502' || /not-null/i.test(mensagem)) {
    return 'Faltam dados obrigatórios no registro.';
  }
  if (codigo === '23514' || /check constraint/i.test(mensagem)) {
    return 'O banco recusou os valores do registro.';
  }
  if (codigo === '22P02' || /invalid input syntax for type uuid/i.test(mensagem)) {
    return 'O lançamento aponta para um registro com identificador inválido (ainda não enviado ao servidor). Descarte e refaça.';
  }
  if (codigo === '22007' || /invalid input syntax for type (date|timestamp)/i.test(mensagem)) {
    return 'O lançamento tem uma data inválida. Corrija a data e tente de novo.';
  }
  if (PADROES_SEM_REDE.some((p) => p.test(mensagem))) {
    return 'Sem conexão com a internet.';
  }
  return mensagem || 'Erro desconhecido ao enviar.';
}

/** Monta o `ErroDoItem` gravado no item. */
export function montarErroDoItem(erro: unknown, classe: ClasseDeErro, em: number): ErroDoItem {
  const { mensagem, codigo } = extrairDadosDoErro(erro);
  const resultado: ErroDoItem = { classe, mensagem: motivoAmigavel(erro), em };
  if (codigo) resultado.codigo = codigo;
  if (mensagem) resultado.detalhe = mensagem;
  return resultado;
}

/** Erro gravado quando o tipo do item não tem executor registrado. */
export function erroSemExecutor(tipo: string, em: number): ErroDoItem {
  return {
    classe: 'permanente',
    // Item criado por uma versão mais nova (ex.: aba antiga aberta depois de uma
    // atualização). Nada se perde: o item fica guardado e, atualizado o app,
    // "Tentar de novo" o envia normalmente.
    mensagem:
      `Este tipo de lançamento ("${tipo}") não é reconhecido por esta versão do aplicativo. ` +
      'Atualize o aplicativo (feche e abra de novo) e toque em "Tentar de novo".',
    codigo: 'TIPO_SEM_EXECUTOR',
    em,
  };
}
