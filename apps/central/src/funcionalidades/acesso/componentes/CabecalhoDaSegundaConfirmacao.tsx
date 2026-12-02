import type { ReactNode } from 'react';

export function CabecalhoDaSegundaConfirmacao({
  titulo,
  children,
}: {
  readonly titulo: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3.5">
      <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Só equipe Máxima
      </p>
      <h1 className="font-display text-[26px] leading-8 font-semibold text-foreground md:text-titulo-1">{titulo}</h1>
      <p className="text-[15px] leading-[22px] text-foreground">{children}</p>
    </div>
  );
}

export function AcoesDaSegundaConfirmacao({ children }: { readonly children: ReactNode }) {
  return <div className="mt-auto flex flex-col gap-3 pt-6">{children}</div>;
}

export const BOTAO_PRINCIPAL = 'h-12 w-full justify-center text-base leading-5';
export const LINK_DE_TEXTO = 'min-h-11 self-center leading-[18px]';
