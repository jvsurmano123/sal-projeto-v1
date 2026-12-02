import { useState, type ReactNode } from 'react';
import { Outlet } from 'react-router';
import type { ModoDoMenu } from '../componentes/ItemDoMenu.tsx';
import { MenuLateral } from '../componentes/MenuLateral.tsx';

export const prancheta = 'S-01' as const;

export function CascaDoPc({ contadorDaCarteira }: { readonly contadorDaCarteira?: ReactNode }) {
  const [modo, setModo] = useState<ModoDoMenu>('aberto');
  return (
    <div className="flex min-h-dvh bg-background font-body text-foreground">
      <a
        href="#conteudo"
        className="sr-only z-30 bg-card px-4 py-2 text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>
      <MenuLateral
        modo={modo}
        aoAlternar={() => {
          setModo((anterior) => (anterior === 'aberto' ? 'recolhido' : 'aberto'));
        }}
        contadorDaCarteira={contadorDaCarteira}
      />
      <main id="conteudo" tabIndex={-1} className="min-w-0 grow focus-visible:outline-none">
        <Outlet />
      </main>
    </div>
  );
}
