import type { CategoriaDoFechamento, LoteDoFechamento } from './tipos.ts';

export function categoriasDoLote(lote: LoteDoFechamento): ReadonlyArray<CategoriaDoFechamento> {
  return lote.composicao.flatMap((linha) => {
    const categoria = linha.categoria;
    return categoria === null || categoria.codigo === 'a_revisar' ? [] : [categoria];
  });
}

export function cabecasDaCategoria(lote: LoteDoFechamento, categoriaId: string): number {
  return lote.composicao
    .filter((linha) => linha.categoria?.id === categoriaId)
    .reduce((total, linha) => total + linha.cabecas, 0);
}
