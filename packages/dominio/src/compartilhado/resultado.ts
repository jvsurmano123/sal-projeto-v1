export type Sucesso<T> = { readonly ok: true; readonly valor: T };

export type Falha<E> = { readonly ok: false; readonly erro: E };

export type Resultado<T, E> = Sucesso<T> | Falha<E>;

export function sucesso<T>(valor: T): Sucesso<T> {
  return { ok: true, valor };
}

export function falha<E>(erro: E): Falha<E> {
  return { ok: false, erro };
}
