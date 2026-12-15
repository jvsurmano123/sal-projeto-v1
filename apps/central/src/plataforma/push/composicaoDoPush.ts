import type { AvisoNoAparelho } from '../../funcionalidades/acesso/portas.ts';
import { comporCampoNoAparelho } from '../campo/composicaoDoCampo.ts';
import { criarAvisoNoAparelhoDoNavegador, vigiarASessaoDoPush } from './avisoNoAparelhoDoNavegador.ts';
import { clienteSupabaseCompartilhado, type ClienteSupabase } from '../supabase/clienteSupabase';
import type { Ambiente } from '../../app/ambiente';

export function comporAvisoNoAparelho(cliente: ClienteSupabase, ambiente: Ambiente): AvisoNoAparelho {
  const avisoNoAparelho = criarAvisoNoAparelhoDoNavegador(window, cliente, ambiente.chavePublicaDoPush);
  vigiarASessaoDoPush(cliente.auth, avisoNoAparelho);
  return avisoNoAparelho;
}

export function comporCampoComOAvisoNoAparelho(ambiente: Ambiente, janela: Window) {
  const cliente = clienteSupabaseCompartilhado(ambiente.supabase);
  const { esquecerAoSair } = criarAvisoNoAparelhoDoNavegador(window, cliente, ambiente.chavePublicaDoPush);
  return comporCampoNoAparelho(cliente, janela, esquecerAoSair);
}

export { ligarSaidaDaCentral } from '../../app/saidaDaCentral.ts';
