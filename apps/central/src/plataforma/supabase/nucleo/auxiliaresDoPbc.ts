import type { FalhaDeConexao, Relogio } from '@central/aplicacao';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';

export function falhaDaPrimeiraResposta(
  respostas: ReadonlyArray<{ readonly error: unknown; readonly status: number }>,
): FalhaDeConexao | undefined {
  const comErro = respostas.find((resposta) => resposta.error !== null && resposta.error !== undefined);
  return comErro === undefined ? undefined : falhaDaConsulta(comErro.status);
}

export type DependenciasDoPbc = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };
