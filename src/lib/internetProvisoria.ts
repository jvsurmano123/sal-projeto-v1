/**
 * PROVISÓRIO — será trocado por `./rede` (`temInternetDeVerdade`) e
 * `./sessaoPronta` (`garantirSessaoPronta`), que vêm da frente
 * `offline-sessao-sw`. As assinaturas são as mesmas: na integração, basta
 * trocar os imports de `@/lib/internetProvisoria` por esses dois arquivos e
 * apagar este.
 */
import { supabase } from './supabase';

/** Tempo máximo do ping de conectividade. */
const TIMEOUT_PING_MS = 5_000;

/** Abaixo disso (ms de validade restante) o token é renovado na hora. */
const MARGEM_RENOVACAO_MS = 60_000;

let pingEmAndamento: Promise<boolean> | null = null;

async function pingarSupabase(timeoutMs: number): Promise<boolean> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // `?_=` evita que um cache (HTTP ou service worker) responda no lugar do servidor.
    const resposta = await fetch(`${url.replace(/\/$/, '')}/auth/v1/health?_=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: chave ? { apikey: chave } : undefined,
      signal: controller.signal,
    });
    resposta.body?.cancel().catch(() => {});
    // 2xx/4xx: o Supabase foi alcançado. 5xx: respondeu, mas não dá para trabalhar agora.
    return resposta.status > 0 && resposta.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Diz se a internet responde de verdade (pinga `/auth/v1/health`).
 * `navigator.onLine === false` → `false` sem pingar. Nunca rejeita.
 */
export function temInternetDeVerdade(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.resolve(false);
  }
  if (pingEmAndamento) return pingEmAndamento;
  pingEmAndamento = pingarSupabase(TIMEOUT_PING_MS).finally(() => {
    pingEmAndamento = null;
  });
  return pingEmAndamento;
}

/**
 * Há sessão no supabase-js com access token válido (ou o refresh deu certo)?
 * Nunca rejeita.
 */
export async function garantirSessaoPronta(): Promise<boolean> {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) return false;
    const expiraEm = data.session.expires_at;
    if (!expiraEm || expiraEm * 1000 - Date.now() > MARGEM_RENOVACAO_MS) return true;
    const renovado = await supabase.auth.refreshSession();
    return !renovado.error && !!renovado.data.session;
  } catch {
    return false;
  }
}
