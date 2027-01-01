import { useEffect, useRef, type FocusEvent } from 'react';

export function useFocoNoTitulo() {
  const ultimoFocado = useRef<Element | null>(null);
  useEffect(() => {
    if (ultimoFocado.current === null || ultimoFocado.current.isConnected) return;
    ultimoFocado.current = null;
    if (document.activeElement !== document.body) return;
    const titulo = document.querySelector('h1');
    titulo?.setAttribute('tabindex', '-1');
    titulo?.focus();
  });
  return {
    onFocus: ({ target }: FocusEvent) => {
      ultimoFocado.current = target;
    },
    onBlur: () => {
      ultimoFocado.current = null;
    },
  };
}
