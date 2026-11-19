import { createClient } from '@supabase/supabase-js';
import { fetchComTimeout } from './rede';
import { validarConfigSupabase } from './supabaseConfig';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Além de exigir as variáveis, confere o FORMATO (projeto *.supabase.co, nunca a chave de serviço).
// O build faz a mesma checagem (scripts/verificar-env.mjs), então isto é a segunda barreira.
const configuracao = validarConfigSupabase(supabaseUrl, supabaseAnonKey);
if (!configuracao.ok) {
  throw new Error(`Configuração do Supabase inválida: ${configuracao.erro}`);
}

/**
 * `global.fetch` com timeout: no supabase-js 2.x ele é usado pelo auth
 * (refresh de token, getUser…), PostgREST, Storage e Functions. Sem isso, uma
 * requisição presa com sinal fraco segura para sempre a trava das filas de
 * sincronização (e o lock de refresh do auth). Quando o tempo estoura, o
 * fetch rejeita com `TimeoutError`: o auth-js converte em
 * `AuthRetryableFetchError` e o PostgREST devolve `{ error, status: 0 }`.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: fetchComTimeout },
});
