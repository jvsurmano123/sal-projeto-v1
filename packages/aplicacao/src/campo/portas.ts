import type { IdDeEvento } from '@central/dominio';

export type GeradorDeId = { readonly novoId: () => IdDeEvento };

export type RepositorioDeEventos<E> = { readonly registrar: (evento: E) => Promise<void> };
