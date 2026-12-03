import type { EnvioDeFoto, ServidorDeFotos } from '@central/aplicacao';
import { esquemaDaFotoGuardada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { FunctionsFetchError } from '@supabase/supabase-js';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';

const FUNCAO = 'guardar-foto';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaFotoGuardada);

export function criarServidorDeFotosSupabase(cliente: ClienteSupabase): ServidorDeFotos {
  return {
    guardarFoto: async (foto: EnvioDeFoto) => {
      const chamada = await cliente.functions.invoke<unknown>(FUNCAO, { body: foto });
      if (chamada.error !== null) {
        return falha(
          chamada.error instanceof FunctionsFetchError ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' },
        );
      }
      const lida = esquemaDaResposta.safeParse(chamada.data);
      return lida.success && lida.data.ok ? sucesso(null) : falha({ codigo: 'falha_no_servidor' });
    },
  };
}
