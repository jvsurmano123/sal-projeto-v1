import { cn } from '@central/ui';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

const FORMAS = {
  texto: '-mx-1 px-1 text-primary hover:underline',
  secundario:
    'justify-center border border-input bg-card px-4 text-foreground hover:border-foreground hover:bg-secondary',
} as const;

export function LinkDeTexto(props: {
  readonly para: string;
  readonly forma?: keyof typeof FORMAS;
  readonly children: ReactNode;
}) {
  return (
    <Link
      to={props.para}
      className={cn(
        'inline-flex h-11 items-center font-body text-sm leading-4.5 font-medium whitespace-nowrap lg:h-10',
        FORMAS[props.forma ?? 'texto'],
      )}
    >
      {props.children}
    </Link>
  );
}
