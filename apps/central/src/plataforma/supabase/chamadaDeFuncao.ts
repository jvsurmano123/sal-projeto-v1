import type { FalhaDoConvite } from '@central/aplicacao';
import { esquemaDeRespostaDaFuncao, esquemaDoConviteAceito, type EsquemaDeEntrada } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import type { ClienteSupabase } from './clienteSupabase.ts';

async function falhaDaChamada(erro: unknown): Promise<FalhaDoConvite> {
  if (erro instanceof FunctionsFetchError) return { codigo: 'sem_conexao' };
  if (!(erro instanceof FunctionsHttpError) || !(erro.context instanceof Response)) {
    return { codigo: 'falha_no_servidor' };
  }
  const corpo: unknown = await erro.context.json().catch(() => undefined);
  const lida = esquemaDeRespostaDaFuncao(esquemaDoConviteAceito).safeParse(corpo);
  const codigo = lida.success && !lida.data.ok ? lida.data.erros[0]?.codigo : undefined;
  return codigo === undefined || codigo === 'defeito_interno' ? { codigo: 'falha_no_servidor' } : { codigo };
}

export type Chamada = { readonly funcao: string; readonly corpo: object };

export type ChamadorDeFuncao = Pick<ClienteSupabase, 'functions'>;

export async function chamar<T>(
  cliente: ChamadorDeFuncao,
  { funcao, corpo }: Chamada,
  esquema: EsquemaDeEntrada<T>,
): Promise<Resultado<T, FalhaDoConvite>> {
  const chamada = await cliente.functions.invoke<unknown>(funcao, { body: { ...corpo } });
  if (chamada.error !== null) return falha(await falhaDaChamada(chamada.error));
  const lida = esquemaDeRespostaDaFuncao(esquema).safeParse(chamada.data);
  return lida.success && lida.data.ok ? sucesso(lida.data.dados) : falha({ codigo: 'falha_no_servidor' });
}
