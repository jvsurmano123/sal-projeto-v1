/**
 * Busca paginada no PostgREST.
 *
 * O Supabase devolve no máximo 1000 linhas por requisição (`max-rows`). Sem
 * paginar, uma consulta maior volta cortada SEM erro, e os registros que
 * ficam de fora somem de gráficos e relatórios. Esta função pede páginas com
 * `.range()` a partir do total já lido e só para na página vazia, então
 * funciona mesmo se o servidor estiver configurado com menos de 1000 por página.
 *
 * A consulta de cada página precisa ter ordem estável (inclua `.order('id')`
 * como desempate): sem isso o Postgres pode repetir ou pular linhas entre
 * páginas.
 */

export const TAMANHO_PAGINA_POSTGREST = 1000;

/** Teto de segurança para não travar o aparelho com uma consulta sem filtro. */
export const MAX_LINHAS_PADRAO = 50_000;

interface RespostaPagina {
  data: unknown[] | null;
  error: { message: string } | null;
}

export class LimiteDeLinhasError extends Error {
  constructor(maxLinhas: number) {
    super(`A consulta passou de ${maxLinhas} linhas. Use um filtro de período.`);
    this.name = 'LimiteDeLinhasError';
  }
}

/**
 * @param pagina monta a consulta de uma página: recebe o intervalo `[de, ate]`
 *   (inclusivo) e devolve `query.range(de, ate)`.
 * @throws o primeiro `error` devolvido pelo Supabase, ou `LimiteDeLinhasError`
 *   se passar de `maxLinhas` (nunca devolve resultado cortado em silêncio).
 */
export async function buscarTodasAsPaginas<T>(
  pagina: (de: number, ate: number) => PromiseLike<RespostaPagina>,
  opcoes: { tamanhoPagina?: number; maxLinhas?: number } = {},
): Promise<T[]> {
  const tamanho = opcoes.tamanhoPagina ?? TAMANHO_PAGINA_POSTGREST;
  const maxLinhas = opcoes.maxLinhas ?? MAX_LINHAS_PADRAO;
  const linhas: T[] = [];

  for (;;) {
    const de = linhas.length;
    const { data, error } = await pagina(de, de + tamanho - 1);
    if (error) throw error;
    const lote = (data ?? []) as T[];
    if (lote.length === 0) return linhas;
    linhas.push(...lote);
    if (linhas.length > maxLinhas) throw new LimiteDeLinhasError(maxLinhas);
  }
}
