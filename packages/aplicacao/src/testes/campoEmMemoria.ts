import type { IdDeEvento } from '@central/dominio';
import type { GeradorDeId, RepositorioDeEventos } from '../campo/portas.ts';

export type RepositorioDeEventosEmMemoria<E> = RepositorioDeEventos<E> & { readonly registrados: ReadonlyArray<E> };

export function criarRepositorioDeEventosEmMemoria<E>(): RepositorioDeEventosEmMemoria<E> {
  const registrados: E[] = [];
  return {
    registrados,
    registrar: (evento) => {
      registrados.push(evento);
      return Promise.resolve();
    },
  };
}

export function criarGeradorDeIdFixo(id: IdDeEvento): GeradorDeId {
  return { novoId: () => id };
}
