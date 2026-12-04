import { cn } from '@central/ui';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router';

export type PropsTileDoCampo = {
  readonly rotulo: string;
  readonly icone: LucideIcon;
  readonly para: string;
  readonly legenda?: string;
  readonly contador?: { readonly quantidade: number; readonly atrasado: boolean };
};

export function TileDoCampo({ rotulo, icone: Icone, para, legenda, contador }: PropsTileDoCampo) {
  return (
    <Link
      to={para}
      className="relative flex h-28 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-2 border-2 border-foreground bg-card text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary"
    >
      <Icone aria-hidden="true" size={32} strokeWidth={2} />
      <span className="text-base leading-5 font-semibold">{rotulo}</span>
      {legenda === undefined ? null : <span className="text-base leading-4.5">{legenda}</span>}
      {contador === undefined || contador.quantidade === 0 ? null : (
        <>
          <span
            aria-hidden="true"
            className={cn(
              'absolute top-1.5 right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-rotulo font-bold tabular-nums text-primary-foreground',
              contador.atrasado ? 'bg-destructive' : 'bg-status-warning',
            )}
          >
            {contador.quantidade}
          </span>
          <span className="sr-only">{`, ${String(contador.quantidade)} ${contador.atrasado ? 'atrasadas' : 'a fazer'}`}</span>
        </>
      )}
    </Link>
  );
}
