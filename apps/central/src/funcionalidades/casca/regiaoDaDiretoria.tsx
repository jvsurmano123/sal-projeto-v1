import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export const TODAS_AS_REGIOES = 'todas';

type RegiaoEscolhida = {
  readonly regiaoId: string | null;
  readonly escolher: (regiaoId: string | null) => void;
};

const CHAVE_DA_REGIAO = 'central.regiao-da-diretoria';

const ContextoDaRegiao = createContext<RegiaoEscolhida>({ regiaoId: null, escolher: () => undefined });

function lerGuardada(): string | null {
  try {
    return globalThis.sessionStorage.getItem(CHAVE_DA_REGIAO);
  } catch {
    return null;
  }
}

function guardar(regiaoId: string | null) {
  try {
    if (regiaoId === null) globalThis.sessionStorage.removeItem(CHAVE_DA_REGIAO);
    else globalThis.sessionStorage.setItem(CHAVE_DA_REGIAO, regiaoId);
  } catch {
    return;
  }
}

export function ProvedorDaRegiaoDaDiretoria({ children }: { readonly children: ReactNode }) {
  const [regiaoId, setRegiaoId] = useState<string | null>(lerGuardada);
  const valor = useMemo<RegiaoEscolhida>(
    () => ({
      regiaoId,
      escolher: (nova) => {
        guardar(nova);
        setRegiaoId(nova);
      },
    }),
    [regiaoId],
  );
  return <ContextoDaRegiao.Provider value={valor}>{children}</ContextoDaRegiao.Provider>;
}

export function useRegiaoDaDiretoria(): RegiaoEscolhida {
  return useContext(ContextoDaRegiao);
}
