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
 * ou escute `EVENTO_SESSAO_PRONTA` (disparado em `window` a cada sucesso).
 *
 * `garantirSessaoPronta()`:
 * - sem internet de verdade (`temInternetDeVerdade`) → `false`, sem tocar no auth;
 * - sem sessão guardada no supabase-js → `false`;
 * - `getSession()` já renova o token se faltar menos de 90 s (margem do
 *   auth-js); se mesmo assim faltar ≤ 60 s, chama `refreshSession()`;
 * - sucesso → dispara `EVENTO_SESSAO_PRONTA` e devolve `true`;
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

async function prepararSessao(): Promise<boolean> {
  try {
    if (!(await temInternetDeVerdade())) return false;

    const { data, error } = await supabase.auth.getSession();
    if (error) {
      registrarErro('getSession', error);
      return false;
    }
    if (!data.session) return false;

    if (!tokenValeMaisQueMargem(data.session)) {
      const renovado = await supabase.auth.refreshSession();
      if (renovado.error || !renovado.data.session) {
        if (renovado.error) registrarErro('refreshSession', renovado.error);
        return false;
      }
    }

    window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_PRONTA));
    return true;
  } catch (err) {
    // Exceção inesperada (rede, lock do auth): trata como "ainda não".
    console.warn('[sessaoPronta] Falha ao preparar a sessão:', err);
    return false;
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
