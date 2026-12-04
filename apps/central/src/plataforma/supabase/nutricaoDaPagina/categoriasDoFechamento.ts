import type { Categoria, LinhaDoLoteDoFechamento } from './tiposDoFechamento.ts';

export function categoriasDoLote(lote: LinhaDoLoteDoFechamento): ReadonlyArray<Categoria> {
  return lote.lote_composicao.flatMap((linha) => {
    const categoria = linha.categoria_animal;
    return categoria === null || categoria.codigo === 'a_revisar' ? [] : [categoria];
  });
}
