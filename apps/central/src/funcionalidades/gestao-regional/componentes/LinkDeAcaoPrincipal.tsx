import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function LinkDeAcaoPrincipal(props: { readonly para: string; readonly children: ReactNode }) {
  return (
    <Link
      to={props.para}
      className="inline-flex h-10 shrink-0 items-center gap-2 bg-primary px-4 font-body text-sm leading-4.5 font-medium whitespace-nowrap text-primary-foreground transition-colors duration-150 hover:bg-success"
    >
      <Plus aria-hidden="true" className="size-4" />
      {props.children}
    </Link>
  );
}
