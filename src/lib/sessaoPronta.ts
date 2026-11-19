/**
 * Sessão pronta — garante um access token válido ANTES de sincronizar.
 *
 * Depois de dias sem sinal o access token (1h) já venceu. Se uma engine de
 * sync mandar requisições nesse estado e o refresh falhar (sinal fraco), o
 * supabase-js cai para a chave anônima e o RLS recusa os registros, que podem
 * ir parar na lista de falhas. Também não queremos que o pré-cache grave
 * listas vazias vindas de uma consulta anônima.
 *
 * Regra para quem sincroniza (filas, outbox, banco local, pré-cache):
 *
 *   if (await garantirSessaoPronta()) { ...envia/baixa... }
 *
 * ou escute `EVENTO_SESSAO_PRONTA` (disparado em `window` só quando a sessão MUDA:
 * ficou pronta depois de não estar, ou o token foi renovado; nunca a cada chamada,
 * senão quem escuta e chama `garantirSessaoPronta` de novo entra em laço).
 *
 * `garantirSessaoPronta()`:
 * - sem internet de verdade (`temInternetDeVerdade`) → `false`, sem tocar no auth;
 * - sem sessão guardada no supabase-js → `false`;
 * - `getSession()` já renova o token se faltar menos de 90 s (margem do
 *   auth-js); se mesmo assim faltar ≤ 60 s, chama `refreshSession()`;
 * - sem sessão no supabase-js, mas com cópia local → tenta restaurá-la (`definirRecuperadorDeSessao`);
 * - sucesso → devolve `true` (e dispara `EVENTO_SESSAO_PRONTA` se a sessão mudou);
 * - erro "retryable" (rede) → `false`, o usuário continua logado localmente;
 * - erro NÃO retryable (refresh token recusado) → `false`; o próprio auth-js
 *   apaga a sessão e emite `SIGNED_OUT`, que o `useAuth` trata como logout.
 * - Nunca rejeita. Chamadas simultâneas compartilham a mesma promessa.
 */
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { temInternetDeVerdade } from './rede';

/** Evento disparado em `window` quando a sessão está pronta para sincronizar. */
export const EVENTO_SESSAO_PRONTA = 'app:sessao-pronta';

/** Abaixo disso (ms de validade restante) o token é renovado na hora. */
export const MARGEM_RENOVACAO_MS = 60_000;

let emAndamento: Promise<boolean> | null = null;
/**
 * Restaura a sessão do supabase-js a partir da cópia local (registrado pelo
 * `useAuth`). Devolve a sessão restaurada ou `null` (sem cópia, sem rede, recusada).
 */
type RecuperadorDeSessao = () => Promise<Session | null>;
let recuperadorDeSessao: RecuperadorDeSessao | null = null;

export function definirRecuperadorDeSessao(fn: RecuperadorDeSessao | null): void {
  recuperadorDeSessao = fn;
}

/** A última chamada terminou com a sessão pronta? Só a MUDANÇA de estado dispara o evento. */
let estavaPronta = false;

/** Volta ao estado inicial (nenhuma sessão pronta ainda). Usado nos testes. */
export function reiniciarEstadoDaSessaoPronta(): void {
  estavaPronta = false;
}

function tokenValeMaisQueMargem(session: Session): boolean {
  if (!session.expires_at) return true;
  return session.expires_at * 1000 - Date.now() > MARGEM_RENOVACAO_MS;
}

function registrarErro(origem: string, error: unknown): void {
  if (isAuthRetryableFetchError(error)) {
    console.warn(`[sessaoPronta] ${origem}: sem rede para renovar a sessão.`, error);
  } else {
    console.warn(`[sessaoPronta] ${origem}: sessão recusada pelo servidor.`, error);
  }
}

/** Resultado "ainda não": zera a memória, para o próximo sucesso valer como "ficou pronta". */
function aindaNao(): false {
  estavaPronta = false;
  return false;
}

async function prepararSessao(): Promise<boolean> {
  try {
    if (!(await temInternetDeVerdade())) return aindaNao();

    let { data, error } = await supabase.auth.getSession();
    if (error) {
      registrarErro('getSession', error);
      return aindaNao();
    }
    // O supabase-js perdeu a sessão (ex.: o sistema limpou o localStorage), mas o
    // app tem a cópia local: tenta restaurar por ela antes de desistir.
    if (!data.session && recuperadorDeSessao) {
      const recuperada = await recuperadorDeSessao();
      if (recuperada) data = { session: recuperada };
    }
    if (!data.session) return aindaNao();

    let renovou = false;
    if (!tokenValeMaisQueMargem(data.session)) {
      const renovado = await supabase.auth.refreshSession();
      if (renovado.error || !renovado.data.session) {
        if (renovado.error) registrarErro('refreshSession', renovado.error);
        return aindaNao();
      }
      renovou = true;
    }

    // O evento marca uma MUDANÇA (ficou pronta ou foi renovada). Quem escuta o
    // evento chama `garantirSessaoPronta` de novo (a outbox faz isso em
    // `processarAgora`): se todo sucesso disparasse, seria um laço infinito.
    const mudou = renovou || !estavaPronta;
    estavaPronta = true;
    if (mudou) window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_PRONTA));
    return true;
  } catch (err) {
    // Exceção inesperada (rede, lock do auth): trata como "ainda não".
    console.warn('[sessaoPronta] Falha ao preparar a sessão:', err);
    return aindaNao();
  }
}

/**
 * Garante sessão com access token válido para sincronizar. Ver o topo do arquivo.
 */
export function garantirSessaoPronta(): Promise<boolean> {
  if (emAndamento) return emAndamento;
  emAndamento = prepararSessao().finally(() => {
    emAndamento = null;
  });
  return emAndamento;
}
