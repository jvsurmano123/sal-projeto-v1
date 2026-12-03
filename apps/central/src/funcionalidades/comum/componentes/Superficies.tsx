import type { ReactNode } from 'react';

export function SeloDeExemplo() {
  return (
    <p
      role="note"
      className="inline-flex items-center gap-2 self-start border border-dashed border-muted-foreground bg-secondary px-2.5 py-1 text-[13px] leading-4 font-medium text-foreground"
    >
      Dados de exemplo
    </p>
  );
}

export function Cartao(props: {
  readonly titulo?: string;
  readonly acao?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 border border-border bg-card p-4 md:p-5 ${props.className ?? ''}`}>
      {props.titulo === undefined ? null : (
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-body text-titulo-3 font-semibold text-foreground">{props.titulo}</h2>
          {props.acao}
        </header>
      )}
      {props.children}
    </section>
  );
}

export type TomDoNumero = 'ok' | 'warning' | 'danger' | 'neutro';

const FAIXA: Record<TomDoNumero, string> = {
  ok: 'border-t-status-ok',
  warning: 'border-t-status-warning',
  danger: 'border-t-status-danger',
  neutro: 'border-t-border',
};

export function Numero(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade?: string;
  readonly detalhe?: string;
  readonly tom?: TomDoNumero;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 border border-t-3 border-border bg-card p-4 ${FAIXA[props.tom ?? 'neutro']}`}
    >
      <span className="text-[13px] leading-4 font-medium text-muted-foreground">{props.rotulo}</span>
      <span className="text-titulo-1 font-semibold text-foreground tabular-nums">
        {props.valor}
        {props.unidade === undefined ? null : (
          <span className="ml-1 text-sm font-normal text-muted-foreground">{props.unidade}</span>
        )}
      </span>
      {props.detalhe === undefined ? null : <span className="text-[13px] text-muted-foreground">{props.detalhe}</span>}
    </div>
  );
}

export function GradeDeNumeros({ children }: { readonly children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{children}</div>;
}

export function Vazio({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <section className="flex max-w-[560px] flex-col items-start gap-2 py-4">
      <h2 className="font-display text-titulo-2 font-semibold text-foreground">{titulo}</h2>
      <div className="text-sm leading-5 text-muted-foreground">{children}</div>
    </section>
  );
}

export function BarraDeUso(props: { readonly rotulo: string; readonly percentual: number }) {
  const largura = Math.min(100, Math.max(0, props.percentual));
  const cor =
    props.percentual >= 100 ? 'bg-status-danger' : props.percentual > 85 ? 'bg-status-warning' : 'bg-status-ok';
  return (
    <div
      role="meter"
      aria-label={props.rotulo}
      aria-valuenow={Math.round(props.percentual)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="flex items-center gap-2"
    >
      <span className="h-2 min-w-16 grow bg-secondary">
        <span className={`block h-2 ${cor}`} style={{ width: `${String(largura)}%` }} />
      </span>
      <span className="text-[13px] tabular-nums">{Math.round(props.percentual)}%</span>
    </div>
  );
}
