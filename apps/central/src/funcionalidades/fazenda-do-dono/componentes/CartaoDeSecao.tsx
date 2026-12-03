import type { ReactNode } from 'react';

export function SobretituloDeSecao({ children }: { readonly children: ReactNode }) {
  return (
    <h2 className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
      {children}
    </h2>
  );
}

export function CartaoDeSecao(props: {
  readonly titulo: string;
  readonly acao?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-3 border border-border bg-card px-4 py-5 md:px-6 ${props.className ?? ''}`}
    >
      <header className="flex items-baseline justify-between gap-2">
        <SobretituloDeSecao>{props.titulo}</SobretituloDeSecao>
        {props.acao}
      </header>
      {props.children}
    </section>
  );
}
