import { useLayoutEffect, useRef, type ReactNode } from 'react';

const FOCAVEIS = 'button:not(:disabled), input:not(:disabled), select:not(:disabled)';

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

function useFocoPreso(aoCancelar: () => void) {
  const caixa = useRef<HTMLDivElement>(null);
  const fechar = useRef(aoCancelar);
  useLayoutEffect(() => {
    fechar.current = aoCancelar;
  }, [aoCancelar]);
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

export function DialogoDosPastos(props: {
  readonly id: string;
  readonly titulo: string;
  readonly children: ReactNode;
  readonly acoes: ReactNode;
  readonly aoCancelar: () => void;
}) {
  const caixa = useFocoPreso(props.aoCancelar);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-veu p-4">
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${props.id}-titulo`}
        aria-describedby={`${props.id}-texto`}
        className="flex w-full max-w-[416px] flex-col bg-card shadow-sobreposta"
      >
        <div className="flex flex-col gap-3 px-6 pt-6 pb-5">
          <h2 id={`${props.id}-titulo`} className="font-display text-titulo-2 font-semibold text-foreground">
            {props.titulo}
          </h2>
          <div id={`${props.id}-texto`} className="flex flex-col gap-3 text-sm leading-5 text-foreground">
            {props.children}
          </div>
        </div>
        <div className="flex justify-end gap-3 bg-secondary px-6 py-3">{props.acoes}</div>
      </div>
    </div>
  );
}
