import { falha, sucesso, type Resultado } from '@central/dominio';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

export type FalhaDaConsultaDaGestao = { readonly codigo: string };

type Consulta<T> = PromiseLike<{
  readonly data: ReadonlyArray<T> | null;
  readonly error: unknown;
  readonly status: number;
}>;

export async function todas<T>(consulta: Consulta<T>): Promise<Resultado<ReadonlyArray<T>, FalhaDaConsultaDaGestao>> {
  const resposta = await consulta;
  return resposta.error === null ? sucesso(resposta.data ?? []) : falha(falhaDaConsulta(resposta.status));
}
