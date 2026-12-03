import { cn } from '@central/ui';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function LinkDeAcao(props: {
  readonly para: string;
  readonly icone?: LucideIcon;
  readonly tipo: 'primario' | 'secundario';
  readonly children: ReactNode;
}) {
  const Icone = props.icone;
  return (
    <Link
      to={props.para}
      className={cn(
        'inline-flex h-11 items-center justify-center gap-2 px-4 font-body text-sm font-medium whitespace-nowrap lg:h-10',
        props.tipo === 'primario'
          ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
          : 'border border-input bg-card text-foreground hover:border-foreground hover:bg-secondary',
      )}
    >
      {Icone === undefined ? null : <Icone aria-hidden="true" className="size-4" />}
      {props.children}
    </Link>
  );
}
