import { useLayoutEffect, type KeyboardEvent, type RefObject } from 'react';

export function prenderFoco(evento: KeyboardEvent<HTMLElement>, aoFechar: () => void) {
  if (evento.key === 'Escape') {
    aoFechar();
    return;
  }
  if (evento.key !== 'Tab') return;
  const focaveis = [...evento.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')];
  const primeiro = focaveis[0];
  const ultimo = focaveis.at(-1);
  if (evento.shiftKey && document.activeElement === primeiro) {
    evento.preventDefault();
    ultimo?.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault();
    primeiro?.focus();
  }
}

export function useFocoQueVolta(inicial: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const gatilho = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inicial.current?.focus();
    return () => gatilho?.focus();
  }, [inicial]);
}
