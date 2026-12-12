import type { AvisoNoAparelho } from '../../funcionalidades/acesso/portas.ts';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';
import { criarServidorDoPushSupabase } from '../supabase/pushSupabase.ts';
import { criarAvisoNoAparelho } from './avisoNoAparelho.ts';
import { criarNavegadorDoPush, type JanelaDoPush } from './navegadorDoPush.ts';

export function criarAvisoNoAparelhoDoNavegador(
  janela: JanelaDoPush,
  cliente: ClienteSupabase,
  chavePublica: string | undefined,
): AvisoNoAparelho {
  return criarAvisoNoAparelho({
    navegador: criarNavegadorDoPush(janela),
    servidor: criarServidorDoPushSupabase(cliente),
    chavePublica,
  });
}
