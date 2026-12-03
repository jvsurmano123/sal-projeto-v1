import { Abas } from '@central/ui';
import type { ReactNode } from 'react';

export type AbaDoComercio = 'compra' | 'venda' | 'abate';

const ABAS = [
  { id: 'compra', rotulo: 'Compra' },
  { id: 'venda', rotulo: 'Venda' },
  { id: 'abate', rotulo: 'Abate' },
];

export function abaDoValor(valor: string): AbaDoComercio {
  return valor === 'compra' || valor === 'abate' ? valor : 'venda';
}

export type PropsAbasDoComercio = {
  readonly ativa: AbaDoComercio;
  readonly aoMudar: (aba: AbaDoComercio) => void;
  readonly children: ReactNode;
};

export function AbasDoComercio({ ativa, aoMudar, children }: PropsAbasDoComercio) {
  return (
    <Abas
      rotulo="Compra, venda ou abate"
      abas={ABAS}
      ativa={ativa}
      aoMudar={(id) => {
        aoMudar(abaDoValor(id));
      }}
    >
      <div className="flex flex-col gap-4 pt-4">{children}</div>
    </Abas>
  );
}
