import { Bell, Search, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LogoDaMaxima } from '../../acesso';

export type LinksDaBarra = {
  readonly busca: string;
  readonly rotuloDaBusca: string;
  readonly notificacoes: string;
  readonly assistente?: string;
  readonly apoio?: ReactNode;
};

const ICONE =
  'flex size-11 items-center justify-center text-foreground md:size-10 md:border md:border-input md:bg-card md:hover:bg-secondary';

export function BarraSuperior({ busca, rotuloDaBusca, notificacoes, assistente, apoio }: LinksDaBarra) {
  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background px-4 md:gap-3 md:px-8">
      <LogoDaMaxima className="w-[98px] shrink-0 md:hidden" />
      <Link
        to={busca}
        className="hidden h-10 w-full max-w-[520px] items-center gap-2.5 border border-input bg-card px-3.5 text-sm text-muted-foreground hover:border-foreground md:flex"
      >
        <Search aria-hidden="true" className="size-4.5 shrink-0" />
        {rotuloDaBusca}
      </Link>
      <span className="grow" />
      <Link to={busca} aria-label={rotuloDaBusca} className={`${ICONE} md:hidden`}>
        <Search aria-hidden="true" className="size-5" />
      </Link>
      {assistente === undefined ? null : (
        <Link
          to={assistente}
          className="flex h-11 items-center gap-2 text-sm font-medium text-foreground md:h-10 md:border md:border-input md:bg-card md:px-4 md:hover:bg-secondary"
        >
          <span className="flex size-11 items-center justify-center md:size-auto">
            <Sparkles aria-hidden="true" className="size-5 md:size-4" />
          </span>
          <span className="sr-only md:not-sr-only">Assistente</span>
        </Link>
      )}
      {apoio}
      <Link to={notificacoes} aria-label="Notificações" className={ICONE}>
        <Bell aria-hidden="true" className="size-5" />
      </Link>
    </header>
  );
}
