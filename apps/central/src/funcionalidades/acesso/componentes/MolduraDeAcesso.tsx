import type { ReactNode } from 'react';
import { LogoDaMaxima } from './LogoDaMaxima';

export function MolduraDeAcesso({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col justify-between gap-10 bg-background px-6 pt-4 pb-6 font-body md:items-center md:px-16 md:py-10">
      <div className="flex h-10 shrink-0 items-center md:h-11 md:self-start">
        <LogoDaMaxima className="w-[150px] md:w-[184px]" />
      </div>
      <main className="flex w-full grow flex-col md:w-[440px] md:grow-0 md:gap-6 md:border md:border-border md:bg-card md:p-10">
        {children}
      </main>
      <footer className="flex justify-center border-t border-border pt-2 md:self-stretch md:justify-start md:border-t-0 md:pt-0">
        <p className="text-xs text-muted-foreground">© 2026 Máxima Agronegócios · Rio Verde (GO)</p>
      </footer>
    </div>
  );
}

export function CabecalhoDeAcesso({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 md:gap-2">
      <h1 className="font-display text-[28px] leading-[34px] font-semibold text-foreground md:text-titulo-1">
        {titulo}
      </h1>
      <p className="text-base leading-6 text-muted-foreground">{children}</p>
    </div>
  );
}
