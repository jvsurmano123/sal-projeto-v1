import { cn } from '@central/ui';
import { CircleCheck, CircleX, Clock, Info, TriangleAlert, WifiOff, type LucideIcon } from 'lucide-react';

export type TomDoSelo = 'ok' | 'warning' | 'danger' | 'informativo' | 'offline';

const TONS: Readonly<Record<TomDoSelo, { readonly cor: string; readonly icone: LucideIcon }>> = {
  ok: { cor: 'bg-status-ok-soft text-status-ok', icone: CircleCheck },
  warning: { cor: 'bg-status-warning-soft text-status-warning', icone: TriangleAlert },
  danger: { cor: 'bg-status-danger-soft text-status-danger', icone: CircleX },
  informativo: { cor: 'bg-status-info-soft text-status-info', icone: Info },
  offline: { cor: 'bg-status-offline-soft text-status-offline', icone: WifiOff },
};

type Props = { readonly tom: TomDoSelo; readonly palavra: string; readonly icone?: LucideIcon };

export function SeloDaRotina({ tom, palavra, icone }: Props) {
  const { cor, icone: padrao } = TONS[tom];
  const Icone = icone ?? padrao;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1 text-base leading-5 font-semibold',
        cor,
      )}
    >
      <Icone aria-hidden="true" size={16} strokeWidth={2} />
      {palavra}
    </span>
  );
}

export const ICONE_A_FAZER = Clock;
