import { cn } from '@central/ui';
import { Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type TomDoAviso = 'informativo' | 'atencao' | 'perigo';

const ESTILO: Readonly<Record<TomDoAviso, { readonly caixa: string; readonly icone: LucideIcon }>> = {
  informativo: { caixa: 'border-status-info bg-status-info-soft', icone: Info },
  atencao: { caixa: 'border-status-warning bg-status-warning-soft', icone: TriangleAlert },
  perigo: { caixa: 'border-status-danger bg-status-danger-soft', icone: TriangleAlert },
};

export type PropsAvisoDoRebanho = {
  readonly tom: TomDoAviso;
  readonly children: ReactNode;
  readonly alerta?: boolean;
};

export function AvisoDoRebanho({ tom, children, alerta }: PropsAvisoDoRebanho) {
  const { caixa, icone: Icone } = ESTILO[tom];
  return (
    <div
      {...(alerta === true ? { role: 'alert' } : { role: 'status' })}
      className={cn('flex items-start gap-3 border-l-4 p-3 text-base leading-6 text-foreground', caixa)}
    >
      <Icone aria-hidden="true" size={24} strokeWidth={2} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
