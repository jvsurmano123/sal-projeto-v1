import type { ReactNode } from 'react';

export function SemBase() {
  return <span className="font-normal text-muted-foreground">sem base</span>;
}

export function ouSemBase(valor: number | null, mostrar: (numero: number) => ReactNode = String): ReactNode {
  return valor === null ? <SemBase /> : mostrar(valor);
}

export function cargaConhecida(horas: number | null, capacidade: number | null) {
  return horas === null || capacidade === null || capacidade === 0 ? null : { horas, capacidade };
}

export function NumeroSemBase(props: { readonly rotulo: string; readonly detalhe: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border border-t-3 border-border border-t-border bg-card p-4">
      <span className="text-[13px] leading-4 font-medium text-muted-foreground">{props.rotulo}</span>
      <span className="text-titulo-3 font-semibold text-muted-foreground">sem base</span>
      <span className="text-[13px] text-muted-foreground">{props.detalhe}</span>
    </div>
  );
}
