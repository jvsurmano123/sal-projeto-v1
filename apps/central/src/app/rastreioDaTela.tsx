import { createContext, use, type ReactNode } from 'react';
import type { RastreadorDeErros } from '@central/aplicacao';

export const rastreadorSemDestino: RastreadorDeErros = {
  capturar: () => Promise.resolve(undefined),
};

export const ContextoDoRastreio = createContext<RastreadorDeErros>(rastreadorSemDestino);

export function ProvedorDeRastreio({ rastreio, children }: { rastreio: RastreadorDeErros; children: ReactNode }) {
  return <ContextoDoRastreio value={rastreio}>{children}</ContextoDoRastreio>;
}

export function useRastreio(): RastreadorDeErros {
  return use(ContextoDoRastreio);
}
