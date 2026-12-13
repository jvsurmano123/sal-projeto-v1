export type CategoriaComCodigo = { readonly id: string; readonly codigo: string };

export type ItensRemapeados<T> = { readonly naGrade: readonly T[]; readonly retirados: readonly T[] };

export function remapearCategoriasPeloCodigo<T extends { readonly categoriaId: string }>(
  itens: readonly T[],
  vigentes: readonly CategoriaComCodigo[],
  conhecidas: readonly CategoriaComCodigo[],
): ItensRemapeados<T> {
  const idsVigentes = new Set(vigentes.map((categoria) => categoria.id));
  const vigentePorCodigo = new Map(vigentes.map((categoria) => [categoria.codigo, categoria.id]));
  const codigoPorId = new Map(conhecidas.map((categoria) => [categoria.id, categoria.codigo]));
  const naGrade: T[] = [];
  const retirados: T[] = [];
  for (const item of itens) {
    if (idsVigentes.has(item.categoriaId)) {
      naGrade.push(item);
      continue;
    }
    const codigo = codigoPorId.get(item.categoriaId);
    const destino = codigo === undefined ? undefined : vigentePorCodigo.get(codigo);
    if (destino === undefined) retirados.push(item);
    else naGrade.push({ ...item, categoriaId: destino });
  }
  return { naGrade, retirados };
}
