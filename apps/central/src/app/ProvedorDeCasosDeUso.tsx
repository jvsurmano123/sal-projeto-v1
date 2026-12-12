import { createContext, use, type ReactNode } from 'react';
import type { CasosDeUso } from './composicao';

const ContextoDosCasosDeUso = createContext<CasosDeUso | null>(null);

export function ProvedorDeCasosDeUso({ casosDeUso, children }: { casosDeUso: CasosDeUso; children: ReactNode }) {
  return <ContextoDosCasosDeUso value={casosDeUso}>{children}</ContextoDosCasosDeUso>;
}

export function useCasosDeUso(): CasosDeUso {
  const casosDeUso = use(ContextoDosCasosDeUso);
  if (casosDeUso === null) throw new Error('useCasosDeUso precisa estar dentro do ProvedorDeCasosDeUso.');
  return casosDeUso;
}

export function useCasosDeUsoSeHouver(): CasosDeUso | null {
  return use(ContextoDosCasosDeUso);
}
