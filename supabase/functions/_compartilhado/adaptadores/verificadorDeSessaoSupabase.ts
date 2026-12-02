import { createClient, isAuthApiError } from '@supabase/supabase-js';
import { ErroInterno } from '@central/dominio';
import type { VerificadorDeSessao } from '../autenticacao.ts';
import type { AmbienteDoServidor } from './ambiente.ts';

const PRIMEIRO_STATUS_DE_DEFEITO = 500;

export function criarVerificadorDeSessaoSupabase(
  ambiente: Pick<AmbienteDoServidor, 'urlDoSupabase' | 'chaveAnonima'>,
): VerificadorDeSessao {
  const cliente = createClient(ambiente.urlDoSupabase, ambiente.chaveAnonima, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return async (token) => {
    const { data, error } = await cliente.auth.getUser(token);
    if (!error) return { id: data.user.id };
    if (isAuthApiError(error) && error.status < PRIMEIRO_STATUS_DE_DEFEITO) return undefined;
    throw new ErroInterno(`falha ao verificar a sessão: ${error.name}`);
  };
}
