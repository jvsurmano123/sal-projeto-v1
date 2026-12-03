import { CircleCheck, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type SituacaoDoTexto = 'ok' | 'warning' | 'danger';

const APARENCIA: Record<SituacaoDoTexto, { readonly Icone: LucideIcon; readonly classe: string }> = {
  ok: { Icone: CircleCheck, classe: 'text-status-ok' },
  warning: { Icone: TriangleAlert, classe: 'text-status-warning' },
  danger: { Icone: CircleX, classe: 'text-status-danger' },
};

export function TextoDeStatus(props: { readonly situacao: SituacaoDoTexto; readonly children: ReactNode }) {
  const { Icone, classe } = APARENCIA[props.situacao];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] leading-4 font-semibold ${classe}`}>
      <Icone aria-hidden="true" className="size-3.5 shrink-0" />
      <span>{props.children}</span>
    </span>
  );
}
