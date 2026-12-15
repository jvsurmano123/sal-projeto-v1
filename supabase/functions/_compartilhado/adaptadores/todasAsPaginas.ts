import type { FalhaDeConexao } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export const LINHAS_POR_PAGINA = 1000;

export type PaginaDaConsulta<L> = {
  readonly data: ReadonlyArray<L> | null;
  readonly error: unknown;
  readonly status: number;
};

type ConsultaDaPagina<L> = (de: number, ate: number) => PromiseLike<PaginaDaConsulta<L>>;

export async function juntarTodasAsPaginas<L>(pagina: ConsultaDaPagina<L>): Promise<PaginaDaConsulta<L>> {
  const linhas: L[] = [];
  for (let de = 0; ; de += LINHAS_POR_PAGINA) {
    const resposta = await pagina(de, de + LINHAS_POR_PAGINA - 1);
    if (resposta.error !== null) return { data: null, error: resposta.error, status: resposta.status };
    const lote = resposta.data ?? [];
    linhas.push(...lote);
    if (lote.length < LINHAS_POR_PAGINA) return { data: linhas, error: null, status: resposta.status };
  }
}

export async function lerTodasAsPaginas<L>(
  pagina: ConsultaDaPagina<L>,
): Promise<Resultado<ReadonlyArray<L>, FalhaDeConexao>> {
  const resposta = await juntarTodasAsPaginas(pagina);
  if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
  return sucesso(resposta.data ?? []);
}
