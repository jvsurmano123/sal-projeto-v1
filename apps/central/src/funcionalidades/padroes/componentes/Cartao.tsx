import type { ReactNode } from 'react';

export function CabecalhoDoCartao(props: { readonly titulo: string; readonly children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-body text-lg leading-[26px] font-semibold text-foreground tabular-nums">{props.titulo}</h2>
      {props.children === undefined ? null : (
        <p className="text-sm leading-5 text-muted-foreground tabular-nums">{props.children}</p>
      )}
    </div>
  );
}

export function Cartao(props: { readonly rotulo: string; readonly children: ReactNode }) {
  return (
    <section
      aria-label={props.rotulo}
      className="flex grow basis-0 flex-col gap-4 border border-border bg-card px-6 py-5"
    >
      {props.children}
    </section>
  );
}
