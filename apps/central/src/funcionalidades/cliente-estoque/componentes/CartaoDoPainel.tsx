import type { ReactNode } from 'react';

export function CartaoDoPainel(props: {
  readonly titulo: string;
  readonly acao?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-2 border border-border bg-card p-4 ${props.className ?? ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base leading-[22px] font-semibold text-foreground">{props.titulo}</h3>
        {props.acao}
      </div>
      {props.children}
    </section>
  );
}
