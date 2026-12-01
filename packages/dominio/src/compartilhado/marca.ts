export type Marca<T, M extends string> = T & { readonly __marca: M };

export function marcar<T, M extends string>(valor: T): Marca<T, M> {
  return valor as Marca<T, M>;
}
