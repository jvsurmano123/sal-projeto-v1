import { useEffect, useState } from 'react';

export type ChecagemDoAparelho = 'sim' | 'nao' | 'sem_suporte';

export type AparelhoDoCampo = {
  readonly protegido: ChecagemDoAparelho;
  readonly instalado: ChecagemDoAparelho;
  readonly abreSemSinal: ChecagemDoAparelho;
  readonly usoEmBytes: number | null;
  readonly cotaEmBytes: number | null;
};

const INICIAL: AparelhoDoCampo = {
  protegido: 'sem_suporte',
  instalado: 'sem_suporte',
  abreSemSinal: 'sem_suporte',
  usoEmBytes: null,
  cotaEmBytes: null,
};

function instaladoNaTela(): ChecagemDoAparelho {
  if (typeof window.matchMedia !== 'function') return 'sem_suporte';
  return window.matchMedia('(display-mode: standalone)').matches ? 'sim' : 'nao';
}

function abreSemSinal(): ChecagemDoAparelho {
  if (!('serviceWorker' in navigator)) return 'sem_suporte';
  return navigator.serviceWorker.controller === null ? 'nao' : 'sim';
}

async function lerAparelho(): Promise<AparelhoDoCampo> {
  const base = { ...INICIAL, instalado: instaladoNaTela(), abreSemSinal: abreSemSinal() };
  if (!('storage' in navigator)) return base;
  const [protegido, estimativa] = await Promise.all([navigator.storage.persisted(), navigator.storage.estimate()]);
  return {
    ...base,
    protegido: protegido ? 'sim' : 'nao',
    usoEmBytes: estimativa.usage ?? null,
    cotaEmBytes: estimativa.quota ?? null,
  };
}

export function useAparelhoDoCampo() {
  const [aparelho, setAparelho] = useState<AparelhoDoCampo>(INICIAL);
  useEffect(() => {
    let vivo = true;
    void lerAparelho()
      .catch(() => INICIAL)
      .then((lido) => {
        if (vivo) setAparelho(lido);
      });
    return () => {
      vivo = false;
    };
  }, []);
  return {
    aparelho,
    proteger: async () => {
      if (!('storage' in navigator)) return;
      const protegido = await navigator.storage.persist().catch(() => false);
      setAparelho((atual) => ({ ...atual, protegido: protegido ? 'sim' : 'nao' }));
    },
  };
}
