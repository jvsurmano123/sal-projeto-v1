import { createClient, isAuthApiError } from '@supabase/supabase-js';
import { ErroInterno } from '@central/dominio';
import type { NivelDaSessao, VerificadorDeSessao } from '../autenticacao.ts';
import type { AmbienteDoServidor } from './ambiente.ts';

const PRIMEIRO_STATUS_DE_DEFEITO = 500;

function cargaDoToken(token: string): unknown {
  const carga = token.split('.')[1] ?? '';
  try {
    const binario = atob(carga.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binario, (letra) => letra.charCodeAt(0))));
  } catch {
    return undefined;
  }
}

export function nivelDaSessaoNoToken(token: string): NivelDaSessao {
  const carga = cargaDoToken(token);
  if (typeof carga !== 'object' || carga === null || !('aal' in carga)) return 'aal1';
  return carga.aal === 'aal2' ? 'aal2' : 'aal1';
}

export function criarVerificadorDeSessaoSupabase(
  ambiente: Pick<AmbienteDoServidor, 'urlDoSupabase' | 'chaveAnonima'>,
): VerificadorDeSessao {
  const cliente = createClient(ambiente.urlDoSupabase, ambiente.chaveAnonima, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return async (token) => {
    const { data, error } = await cliente.auth.getUser(token);
    if (!error) return { id: data.user.id, nivelDaSessao: nivelDaSessaoNoToken(token) };
    if (isAuthApiError(error) && error.status < PRIMEIRO_STATUS_DE_DEFEITO) return undefined;
    throw new ErroInterno(`falha ao verificar a sessão: ${error.name}`);
  };
}
