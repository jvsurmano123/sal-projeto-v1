import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@central/contratos';
import type { AmbienteDoServidor } from './ambiente.ts';

export type ClienteDoServidor = SupabaseClient<Database, 'central'>;

export function criarClienteDoServidor(
  ambiente: Pick<AmbienteDoServidor, 'urlDoSupabase' | 'chaveDeServico'>,
): ClienteDoServidor {
  return createClient<Database, 'central'>(ambiente.urlDoSupabase, ambiente.chaveDeServico, {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function criarClienteDeLogin(
  ambiente: Pick<AmbienteDoServidor, 'urlDoSupabase' | 'chaveAnonima'>,
): ClienteDoServidor {
  return createClient<Database, 'central'>(ambiente.urlDoSupabase, ambiente.chaveAnonima, {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function criarClienteDoUsuario(
  ambiente: Pick<AmbienteDoServidor, 'urlDoSupabase' | 'chaveAnonima'>,
  token: string,
): ClienteDoServidor {
  return createClient<Database, 'central'>(ambiente.urlDoSupabase, ambiente.chaveAnonima, {
    db: { schema: 'central' },
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
