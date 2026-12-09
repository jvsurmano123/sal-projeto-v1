import { useLayoutEffect, useRef } from 'react';

const FOCAVEIS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

function prenderTab(evento: KeyboardEvent, caixa: HTMLElement | null) {
  const focaveis = [...(caixa?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? [])];
  const primeiro = focaveis.at(0);
  const ultimo = focaveis.at(-1);
  if (primeiro === undefined || ultimo === undefined) return;
  if (evento.shiftKey && document.activeElement === primeiro) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault();
    primeiro.focus();
  }
}

export function useFocoPreso(aoFechar: () => void) {
  const caixa = useRef<HTMLDivElement>(null);
  const fechar = useRef(aoFechar);
  useLayoutEffect(() => {
    fechar.current = aoFechar;
  }, [aoFechar]);
  useLayoutEffect(() => {
    const gatilho = document.activeElement;
    caixa.current?.querySelector<HTMLElement>(FOCAVEIS)?.focus();
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') fechar.current();
      if (evento.key === 'Tab') prenderTab(evento, caixa.current);
    };
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      if (gatilho instanceof HTMLElement) gatilho.focus();
    };
  }, []);
  return caixa;
}
