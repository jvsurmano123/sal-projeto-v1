import { cn } from '@central/ui';
import { Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type TomDoAviso = 'informativo' | 'atencao' | 'perigo';

export type FormaDoAviso = 'faixa' | 'caixa';

type Estilo = {
  readonly faixa: string;
  readonly caixa: string;
  readonly icone: LucideIcon;
  readonly corDoIcone: string;
};

const ESTILO: Readonly<Record<TomDoAviso, Estilo>> = {
  informativo: {
    faixa: 'border-l-3 border-status-info bg-status-info-soft',
    caixa: 'bg-status-info-soft',
    icone: Info,
    corDoIcone: 'text-status-info',
  },
  atencao: {
    faixa: 'border-l-3 border-status-warning bg-status-warning-soft',
    caixa: 'bg-status-warning-soft',
    icone: TriangleAlert,
    corDoIcone: 'text-status-warning',
  },
  perigo: {
    faixa: 'border-l-3 border-status-danger bg-status-danger-soft',
    caixa: 'bg-status-danger-soft',
    icone: TriangleAlert,
    corDoIcone: 'text-status-danger',
  },
};

export type PropsAvisoDoRebanho = {
  readonly tom: TomDoAviso;
  readonly children: ReactNode;
  readonly alerta?: boolean;
  readonly forma?: FormaDoAviso;
};

export function AvisoDoRebanho({ tom, children, alerta, forma = 'faixa' }: PropsAvisoDoRebanho) {
  const { faixa, caixa, icone: Icone, corDoIcone } = ESTILO[tom];
  const comIcone = forma === 'caixa';
  return (
    <div
      {...(alerta === true ? { role: 'alert' } : { role: 'status' })}
      className={cn(
        'flex items-start gap-2 text-base leading-5 text-foreground',
        comIcone ? `p-2.5 ${caixa}` : `p-3 ${faixa}`,
      )}
    >
      {comIcone ? <Icone aria-hidden="true" size={20} strokeWidth={2} className={cn('shrink-0', corDoIcone)} /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
