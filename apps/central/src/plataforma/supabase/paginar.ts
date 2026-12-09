import { falha, sucesso, type Resultado } from '@central/dominio';

export const TAMANHO_DA_PAGINA = 1000;

export async function paginar<T, E>(
  buscarPagina: (de: number, ate: number) => Promise<Resultado<ReadonlyArray<T>, E>>,
  tamanho = TAMANHO_DA_PAGINA,
): Promise<Resultado<ReadonlyArray<T>, E>> {
  const todos: T[] = [];
  for (let de = 0; ; de += tamanho) {
    const pagina = await buscarPagina(de, de + tamanho - 1);
    if (!pagina.ok) return pagina;
    todos.push(...pagina.valor);
    if (pagina.valor.length < tamanho) return sucesso(todos);
  }
}

export const falhaDaPagina = falha;
