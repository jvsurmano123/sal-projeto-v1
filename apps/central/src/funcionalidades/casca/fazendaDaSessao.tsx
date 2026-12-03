import type { FazendaDaPessoa } from '@central/aplicacao';
import { createContext, use, type ReactNode } from 'react';

const ContextoDaFazenda = createContext<FazendaDaPessoa | null>(null);

export function ProvedorDaFazendaDaSessao(props: { readonly fazenda: FazendaDaPessoa; readonly children: ReactNode }) {
  return <ContextoDaFazenda value={props.fazenda}>{props.children}</ContextoDaFazenda>;
}

export function useFazendaDaSessao(): FazendaDaPessoa {
  const fazenda = use(ContextoDaFazenda);
  if (fazenda === null) throw new Error('useFazendaDaSessao precisa estar dentro da casca da fazenda.');
  return fazenda;
}
