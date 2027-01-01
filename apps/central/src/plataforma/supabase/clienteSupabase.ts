import { AuthClient, createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@central/contratos';
import { criarGuardaDaSessao } from './guardaDaSessao.ts';
import { sairEmSeparado, type SaidaDaSessao } from './sessaoGuardada.ts';

export type ClienteSupabase = SupabaseClient<Database, 'central'>;

export type EnderecoDoSupabase = {
  readonly url: string;
  readonly chavePublica: string;
};

function saidaSeparada({ url, chavePublica }: EnderecoDoSupabase, sessaoGuardada: string): SaidaDaSessao {
  let guardada: string | null = sessaoGuardada;
  return new AuthClient({
    url: new URL('auth/v1', url.endsWith('/') ? url : `${url}/`).href,
    headers: { apikey: chavePublica, Authorization: `Bearer ${chavePublica}` },
    storageKey: '',
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: true,
    lock: (_nome, _prazo, executar) => executar(),
    storage: {
      getItem: (chave) => (chave === '' ? guardada : null),
      setItem: (chave, texto) => {
        if (chave === '') guardada = texto;
      },
      removeItem: (chave) => {
        if (chave === '') guardada = null;
      },
    },
  });
}

export function criarClienteSupabase(endereco: EnderecoDoSupabase): ClienteSupabase {
  const guarda = typeof localStorage === 'undefined' ? null : criarGuardaDaSessao(localStorage);
  const cliente = createClient<Database, 'central'>(endereco.url, endereco.chavePublica, {
    db: { schema: 'central' },
    auth: { flowType: 'pkce', ...(guarda === null ? {} : { storage: guarda.storage }) },
    ...(guarda === null ? {} : { global: { fetch: guarda.fetch } }),
  });
  sairEmSeparado(cliente.auth, (sessaoGuardada) => saidaSeparada(endereco, sessaoGuardada));
  return cliente;
}

const compartilhados = new Map<string, ClienteSupabase>();

export function clienteSupabaseCompartilhado(endereco: EnderecoDoSupabase): ClienteSupabase {
  const chave = `${endereco.url}|${endereco.chavePublica}`;
  const existente = compartilhados.get(chave);
  if (existente !== undefined) return existente;
  const novo = criarClienteSupabase(endereco);
  compartilhados.set(chave, novo);
  return novo;
}
