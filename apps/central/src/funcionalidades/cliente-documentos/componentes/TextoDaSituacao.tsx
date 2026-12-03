import { CircleCheck, TriangleAlert, type LucideIcon } from 'lucide-react';

export type TomDoTexto = 'ok' | 'warning' | 'informativo' | 'neutro';

const APARENCIA: Record<TomDoTexto, { readonly Icone: LucideIcon | null; readonly classe: string }> = {
  ok: { Icone: CircleCheck, classe: 'text-status-ok' },
  warning: { Icone: TriangleAlert, classe: 'text-status-warning' },
  informativo: { Icone: null, classe: 'text-status-info' },
  neutro: { Icone: null, classe: 'text-muted-foreground' },
};

export function TextoDaSituacao(props: { readonly tom: TomDoTexto; readonly children: string }) {
  const { Icone, classe } = APARENCIA[props.tom];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] leading-4 font-medium ${classe}`}>
      {Icone === null ? null : <Icone aria-hidden="true" className="size-3.5 shrink-0" />}
      {props.children}
    </span>
  );
}
