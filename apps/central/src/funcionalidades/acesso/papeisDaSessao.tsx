import type { PapelNaEquipeMaxima } from '@central/dominio';
import { createContext, use, type ReactNode } from 'react';

const ContextoDosPapeis = createContext<ReadonlyArray<PapelNaEquipeMaxima> | null>(null);

export function ProvedorDosPapeis(props: {
  readonly papeis: ReadonlyArray<PapelNaEquipeMaxima>;
  readonly children: ReactNode;
}) {
  return <ContextoDosPapeis value={props.papeis}>{props.children}</ContextoDosPapeis>;
}

export function usePapeisDaSessao(): ReadonlyArray<PapelNaEquipeMaxima> {
  const papeis = use(ContextoDosPapeis);
  if (papeis === null) throw new Error('usePapeisDaSessao precisa estar atrás do PortaoDeAcesso.');
  return papeis;
}
