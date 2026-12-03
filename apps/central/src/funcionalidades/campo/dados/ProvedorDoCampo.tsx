import type { CasosDeUsoDoCampo } from '@central/aplicacao';
import { createContext, use, type ReactNode } from 'react';

const ContextoDoCampo = createContext<CasosDeUsoDoCampo | null>(null);

export function ProvedorDoCampo({
  campo,
  children,
}: {
  readonly campo: CasosDeUsoDoCampo;
  readonly children: ReactNode;
}) {
  return <ContextoDoCampo value={campo}>{children}</ContextoDoCampo>;
}

export function useCasosDoCampo(): CasosDeUsoDoCampo {
  const campo = use(ContextoDoCampo);
  if (campo === null) throw new Error('useCasosDoCampo precisa estar dentro do ProvedorDoCampo.');
  return campo;
}
