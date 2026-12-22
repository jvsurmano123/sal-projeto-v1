import type { EnvioDeFoto, ErroDaFoto, ServidorDeFotos } from '@central/aplicacao';
import { esquemaDaFotoGuardada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';

const FUNCAO = 'guardar-foto';
const LIMITE_DO_ENVIO_EM_MS = 120_000;
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaFotoGuardada);

async function erroDaChamada(erro: unknown): Promise<ErroDaFoto> {
  if (erro instanceof FunctionsFetchError) return { codigo: 'sem_conexao' };
  if (!(erro instanceof FunctionsHttpError) || !(erro.context instanceof Response))
    return { codigo: 'falha_no_servidor' };
  const lida = esquemaDaResposta.safeParse(await erro.context.json().catch(() => undefined));
  const codigo = lida.success && !lida.data.ok ? lida.data.erros[0]?.codigo : undefined;
  return { codigo: codigo === undefined || codigo === 'defeito_interno' ? 'falha_no_servidor' : codigo };
}

export function criarServidorDeFotosSupabase(cliente: Pick<ClienteSupabase, 'functions'>): ServidorDeFotos {
  return {
    guardarFoto: async (foto: EnvioDeFoto) => {
      const chamada = await cliente.functions.invoke<unknown>(FUNCAO, { body: foto, timeout: LIMITE_DO_ENVIO_EM_MS });
      if (chamada.error !== null) return falha(await erroDaChamada(chamada.error));
      const lida = esquemaDaResposta.safeParse(chamada.data);
      return lida.success && lida.data.ok ? sucesso(null) : falha({ codigo: 'falha_no_servidor' });
    },
  };
}
