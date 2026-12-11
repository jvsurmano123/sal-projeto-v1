import { cn } from '@central/ui';
import type { ReactNode } from 'react';

export type TomDoCartao = 'neutro' | 'ok' | 'warning' | 'danger' | 'estimado';

const TOM: Record<TomDoCartao, string> = {
  neutro: 'border-border',
  ok: 'border-border border-t-3 border-t-status-ok',
  warning: 'border-border border-t-3 border-t-status-warning',
  danger: 'border-border border-t-3 border-t-status-danger',
  estimado: 'border-dashed border-muted-foreground bg-status-estimated-soft',
};

export function Cartao(props: {
  readonly titulo?: string;
  readonly acao?: ReactNode;
  readonly tom?: TomDoCartao;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-4 border bg-card p-4 lg:p-6',
        TOM[props.tom ?? 'neutro'],
        props.className,
      )}
    >
      {props.titulo === undefined && props.acao === undefined ? null : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
            {props.titulo}
          </h3>
          {props.acao}
        </div>
      )}
      {props.children}
    </section>
  );
}

export function Numero(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly valorAcessorio?: ReactNode;
  readonly selo?: ReactNode;
  readonly unidade?: string;
  readonly detalhe?: ReactNode;
  readonly tom?: TomDoCartao;
}) {
  return (
    <div className={cn('flex min-w-0 flex-1 flex-col gap-1 border bg-card p-4', TOM[props.tom ?? 'neutro'])}>
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] leading-4 font-medium text-muted-foreground">{props.rotulo}</span>
        {props.selo}
      </span>
      <span className="flex flex-wrap items-baseline gap-x-1.5">
        {props.valorAcessorio}
        <span className="text-2xl leading-8 font-semibold text-foreground tabular-nums">{props.valor}</span>
        {props.unidade === undefined ? null : (
          <span className="text-[13px] leading-4 text-muted-foreground">{props.unidade}</span>
        )}
      </span>
      {props.detalhe === undefined ? null : (
        <span className="text-xs leading-4 text-muted-foreground">{props.detalhe}</span>
      )}
    </div>
  );
}

export function FaixaDeNumeros({ children }: { readonly children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-flow-col xl:grid-cols-none xl:auto-cols-fr">
      {children}
    </div>
  );
}
