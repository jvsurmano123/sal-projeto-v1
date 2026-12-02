import { useSyncExternalStore } from 'react';

export type LarguraDaTela = 'celular' | 'pc';

const CONSULTA_DO_PC = '(min-width: 768px)';

function consulta(): MediaQueryList | undefined {
  return typeof window.matchMedia === 'function' ? window.matchMedia(CONSULTA_DO_PC) : undefined;
}

function observar(avisar: () => void): () => void {
  const lista = consulta();
  lista?.addEventListener('change', avisar);
  return () => {
    lista?.removeEventListener('change', avisar);
  };
}

function larguraAtual(): LarguraDaTela {
  const lista = consulta();
  return lista === undefined || lista.matches ? 'pc' : 'celular';
}

export function useLarguraDaTela(): LarguraDaTela {
  return useSyncExternalStore(observar, larguraAtual, () => 'pc');
}
