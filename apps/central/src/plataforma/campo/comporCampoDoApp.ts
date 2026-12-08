import type { CasosDeUsoDoCampo } from '@central/aplicacao';
import { clienteSupabaseCompartilhado, type EnderecoDoSupabase } from '../supabase/clienteSupabase';
import { comporCampoNoAparelho } from './composicaoDoCampo.ts';

export function comporCampoDoApp(endereco: EnderecoDoSupabase, janela: Window): CasosDeUsoDoCampo {
  return comporCampoNoAparelho(clienteSupabaseCompartilhado(endereco), janela);
}
