import { esquemaDaRespostaSemDetalhe } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import type { ClienteSupabase } from '../clienteSupabase.ts';

export type FalhaDoComando = { readonly codigo: string };

const CODIGO_DE_DEFEITO = 'defeito_interno';

async function falhaDaChamada(erro: unknown): Promise<FalhaDoComando> {
  if (erro instanceof FunctionsFetchError) return { codigo: 'sem_conexao' };
  if (!(erro instanceof FunctionsHttpError) || !(erro.context instanceof Response)) {
    return { codigo: 'falha_no_servidor' };
  }
  const lida = esquemaDaRespostaSemDetalhe.safeParse(await erro.context.json().catch(() => undefined));
  const codigo = lida.success && !lida.data.ok ? lida.data.erros[0]?.codigo : undefined;
  return { codigo: codigo === undefined || codigo === CODIGO_DE_DEFEITO ? 'falha_no_servidor' : codigo };
}

export async function chamarFuncao(
  cliente: ClienteSupabase,
  funcao: string,
  corpo: Readonly<Record<string, unknown>>,
): Promise<Resultado<unknown, FalhaDoComando>> {
  const chamada = await cliente.functions.invoke<unknown>(funcao, { body: corpo });
  if (chamada.error !== null) return falha(await falhaDaChamada(chamada.error));
  const lida = esquemaDaRespostaSemDetalhe.safeParse(chamada.data);
  if (!lida.success || !lida.data.ok) return falha({ codigo: 'falha_no_servidor' });
  return sucesso(lida.data.dados);
}
