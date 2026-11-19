/**
 * Recupera a sessão do supabase-js a partir da cópia local (IndexedDB).
 *
 * O supabase-js guarda a sessão no localStorage; o app guarda uma cópia com os
 * tokens no IndexedDB (`usuarioLocal`, espelhada a cada TOKEN_REFRESHED/SIGNED_IN).
 * Se o localStorage some (limpeza do sistema, "limpar dados do site" parcial) e
 * o IndexedDB permanece, `setSession` com a cópia renova pelo refresh token e a
 * pessoa continua logada, sem digitar a senha de novo.
 *
 * Nunca rejeita. Resultado:
 * - `recuperada`: o servidor aceitou; vem a sessão renovada;
 * - `sem-copia`: não há cópia local (nada a recuperar);
 * - `sem-rede`: não deu para falar com o servidor (offline, lie-fi, erro 5xx):
 *   NÃO é recusa, o usuário local continua valendo;
 * - `recusada`: o servidor recusou a cópia (4xx: refresh token inválido/já
 *   usado/revogado). A cópia pode estar velha (o app foi fechado entre a troca
 *   do token e o espelhamento), então quem trata não deve apagar os dados.
 */
import { AuthApiError, isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { lerUsuarioLocal, type UsuarioLocal } from './usuarioLocal';

export type ResultadoRecuperacao =
  | { tipo: 'recuperada'; session: Session }
  | { tipo: 'sem-copia' }
  | { tipo: 'sem-rede' }
  | { tipo: 'recusada' };

export async function recuperarSessaoDaCopia(copia?: UsuarioLocal | null): Promise<ResultadoRecuperacao> {
  const local = copia ?? (await lerUsuarioLocal());
  if (!local?.session?.refresh_token) return { tipo: 'sem-copia' };
  try {
    const { data, error } = await supabase.auth.setSession({
      access_token: local.session.access_token,
      refresh_token: local.session.refresh_token,
    });
    if (error) {
      if (isAuthRetryableFetchError(error)) return { tipo: 'sem-rede' };
      const status = (error as { status?: number }).status;
      const recusou = error instanceof AuthApiError && typeof status === 'number' && status >= 400 && status < 500;
      return recusou ? { tipo: 'recusada' } : { tipo: 'sem-rede' };
    }
    if (!data.session) return { tipo: 'sem-rede' };
    return { tipo: 'recuperada', session: data.session };
  } catch (err) {
    console.warn('[recuperarSessao] Sem resposta do servidor ao recuperar a sessão:', err);
    return { tipo: 'sem-rede' };
  }
}
