import { useSyncExternalStore } from 'react';

export type Observavel<T> = {
  readonly ler: () => T;
  readonly observar: (aoMudar: () => void) => () => void;
};

export function criarObservavel<T>(inicial: T): Observavel<T> & { readonly mudar: (novo: T) => void } {
  const guardado = { valor: inicial };
  const ouvintes = new Set<() => void>();
  return {
    ler: () => guardado.valor,
    observar: (aoMudar) => {
      ouvintes.add(aoMudar);
      return () => {
        ouvintes.delete(aoMudar);
      };
    },
    mudar: (novo) => {
      guardado.valor = novo;
      for (const avisar of ouvintes) avisar();
    },
  };
}

export function useObservavel<T>({ observar, ler }: Observavel<T>): T {
  return useSyncExternalStore(observar, ler, ler);
}
