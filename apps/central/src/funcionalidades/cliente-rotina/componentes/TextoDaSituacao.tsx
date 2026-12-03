import type { EstadoDoSelo } from '@central/ui';
import { CircleCheck, CircleX, GitMerge, Info, TriangleAlert, WifiOff, type LucideIcon } from 'lucide-react';

const APARENCIA: Partial<Record<EstadoDoSelo, { readonly Icone: LucideIcon; readonly classe: string }>> = {
  ok: { Icone: CircleCheck, classe: 'text-status-ok' },
  conflict: { Icone: GitMerge, classe: 'text-status-conflict' },
  danger: { Icone: CircleX, classe: 'text-status-danger' },
  warning: { Icone: TriangleAlert, classe: 'text-status-warning' },
  ['info']: { Icone: Info, classe: 'text-status-info' },
  offline: { Icone: WifiOff, classe: 'text-status-offline' },
};

export function TextoDaSituacao(props: { readonly estado: EstadoDoSelo; readonly palavra: string }) {
  const aparencia = APARENCIA[props.estado];
  if (aparencia === undefined) return <span className="font-semibold">{props.palavra}</span>;
  const { Icone, classe } = aparencia;
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${classe}`}>
      <Icone aria-hidden="true" className="size-3.5 shrink-0" />
      {props.palavra}
    </span>
  );
}
