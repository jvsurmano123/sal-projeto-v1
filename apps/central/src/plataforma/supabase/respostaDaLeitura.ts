import { falha, sucesso, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '@central/aplicacao';

const STATUS_SEM_RESPOSTA = 0;

export type RespostaDaConsulta<L> =
  | { readonly data: L; readonly error: null; readonly status: number }
  | { readonly data: null; readonly error: Error; readonly status: number };

export type LinhaInvalida = { readonly codigo: 'linha_invalida' };

export const LINHA_INVALIDA: LinhaInvalida = { codigo: 'linha_invalida' };

export function falhaDaConsulta(status: number): FalhaDeConexao {
  return status === STATUS_SEM_RESPOSTA ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' };
}

export function lerResposta<L, T>(
  resposta: RespostaDaConsulta<L>,
  converter: (linhas: L) => Resultado<T, unknown>,
): Resultado<T, FalhaDeConexao> {
  if (resposta.error !== null) {
    return falha(falhaDaConsulta(resposta.status));
  }
  const convertido = converter(resposta.data);
  return convertido.ok ? convertido : falha({ codigo: 'falha_no_servidor' });
}

export function converterTodas<L, T, E>(
  linhas: ReadonlyArray<L>,
  converter: (linha: L) => Resultado<T, E>,
): Resultado<ReadonlyArray<T>, E> {
  const convertidas: T[] = [];
  for (const linha of linhas) {
    const convertida = converter(linha);
    if (!convertida.ok) {
      return convertida;
    }
    convertidas.push(convertida.valor);
  }
  return sucesso(convertidas);
}
