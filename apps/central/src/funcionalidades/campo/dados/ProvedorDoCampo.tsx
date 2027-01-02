import type { CasosDeUsoDoCampo } from '@central/aplicacao';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { criarRascunhosDoAparelho, type RascunhosDoAparelho } from './guardaDeRascunhos.ts';

const ContextoDoCampo = createContext<CasosDeUsoDoCampo | null>(null);
const ContextoDosRascunhos = createContext<RascunhosDoAparelho | null>(null);

export function ProvedorDoCampo({
  campo,
  children,
}: {
  readonly campo: CasosDeUsoDoCampo;
  readonly children: ReactNode;
}) {
  const [rascunhos] = useState(criarRascunhosDoAparelho);
  useEffect(() => {
    const avisarAntesDePerder = (evento: BeforeUnloadEvent) => {
      if (rascunhos.temSoNaMemoria()) evento.preventDefault();
    };
    window.addEventListener('beforeunload', avisarAntesDePerder);
    return () => {
      window.removeEventListener('beforeunload', avisarAntesDePerder);
    };
  }, [rascunhos]);
  return (
    <ContextoDoCampo value={campo}>
      <ContextoDosRascunhos value={rascunhos}>{children}</ContextoDosRascunhos>
    </ContextoDoCampo>
  );
}

export function useRascunhosDoAparelho(): RascunhosDoAparelho {
  const rascunhos = use(ContextoDosRascunhos);
  if (rascunhos === null) throw new Error('useRascunhosDoAparelho precisa estar dentro do ProvedorDoCampo.');
  return rascunhos;
}

export function useCasosDoCampo(): CasosDeUsoDoCampo {
  const campo = use(ContextoDoCampo);
  if (campo === null) throw new Error('useCasosDoCampo precisa estar dentro do ProvedorDoCampo.');
  return campo;
}
