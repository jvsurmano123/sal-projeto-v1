import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@central/contratos';

export type ClienteSupabase = SupabaseClient<Database, 'central'>;

export type EnderecoDoSupabase = {
  readonly url: string;
  readonly chavePublica: string;
};

export function criarClienteSupabase(endereco: EnderecoDoSupabase): ClienteSupabase {
  return createClient<Database, 'central'>(endereco.url, endereco.chavePublica, { db: { schema: 'central' } });
}
