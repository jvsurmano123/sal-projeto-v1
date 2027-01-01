import { useEffect, useState } from 'react';
import {
  conferirAberturaSemSinal,
  observarAberturaSemSinal,
  partesDoNavegador,
  type ChecagemDoAparelho,
} from './abreSemSinal.ts';

export type { ChecagemDoAparelho };

export type AparelhoDoCampo = {
  readonly leitura: 'lendo' | 'lido';
  readonly protegido: ChecagemDoAparelho;
  readonly instalado: ChecagemDoAparelho;
  readonly abreSemSinal: ChecagemDoAparelho;
  readonly usoEmBytes: number | null;
  readonly cotaEmBytes: number | null;
};

const LENDO: AparelhoDoCampo = {
  leitura: 'lendo',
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

async function lerProtecao(): Promise<ChecagemDoAparelho> {
  try {
    return (await navigator.storage.persisted()) ? 'sim' : 'nao';
  } catch {
    return 'sem_suporte';
  }
}

async function lerEspaco(): Promise<Pick<AparelhoDoCampo, 'usoEmBytes' | 'cotaEmBytes'>> {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return { usoEmBytes: usage ?? null, cotaEmBytes: quota ?? null };
  } catch {
    return { usoEmBytes: null, cotaEmBytes: null };
  }
}

async function lerAparelho(): Promise<AparelhoDoCampo> {
  const [protegido, espaco, abreSemSinal] = await Promise.all([
    lerProtecao(),
    lerEspaco(),
    conferirAberturaSemSinal(partesDoNavegador()),
  ]);
  return { leitura: 'lido', protegido, instalado: instaladoNaTela(), abreSemSinal, ...espaco };
}

async function pedirProtecao(): Promise<ChecagemDoAparelho> {
  try {
    return (await navigator.storage.persist()) ? 'sim' : 'nao';
  } catch {
    return 'nao';
  }
}

export function useAparelhoDoCampo() {
  const [aparelho, setAparelho] = useState<AparelhoDoCampo>(LENDO);
  const [pedidoDeProtecao, setPedidoDeProtecao] = useState<'nenhum' | 'recusado'>('nenhum');
  useEffect(() => {
    let leituraAtual = 0;
    const reler = () => {
      leituraAtual += 1;
      const estaLeitura = leituraAtual;
      void lerAparelho().then((lido) => {
        if (estaLeitura === leituraAtual) setAparelho(lido);
      });
    };
    reler();
    const parar = observarAberturaSemSinal(reler);
    return () => {
      leituraAtual += 1;
      parar();
    };
  }, []);
  return {
    aparelho,
    pedidoDeProtecao,
    proteger: async () => {
      const protegido = await pedirProtecao();
      setPedidoDeProtecao(protegido === 'sim' ? 'nenhum' : 'recusado');
      setAparelho((atual) => ({ ...atual, protegido }));
    },
  };
}
