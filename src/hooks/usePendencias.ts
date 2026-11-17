/**
 * Pendências da outbox (lançamentos ainda não enviados ao servidor).
 *
 * Assina `assinarPendencias` (que avisa a cada mudança, inclusive de outra
 * aba) e mantém o resumo. Com `comLista`, também mantém a lista completa,
 * re-buscada a cada aviso.
 *
 * Se a outbox não puder ser lida (ex.: IndexedDB indisponível), o hook não
 * derruba a tela: fica com o resumo zerado e expõe `erro`.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  assinarPendencias,
  contarPendencias,
  listarPendencias,
  type ItemOutboxVisivel,
  type ResumoPendencias,
} from '@/lib/outbox';

export const RESUMO_VAZIO: ResumoPendencias = {
  aguardando: 0,
  comProblema: 0,
  total: 0,
  bloqueados: 0,
};

export interface OpcoesUsePendencias {
  /** Também carrega a lista de itens (tela de Pendências). */
  comLista?: boolean;
}

export interface EstadoPendencias {
  resumo: ResumoPendencias;
  /** Só com `comLista`; `null` até a primeira leitura. */
  lista: ItemOutboxVisivel[] | null;
  carregando: boolean;
  erro: Error | null;
  /** Relê resumo (e lista, se pedida) agora. */
  recarregar: () => Promise<void>;
}

function comoErro(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

export function usePendencias(opcoes: OpcoesUsePendencias = {}): EstadoPendencias {
  const { comLista = false } = opcoes;
  const [resumo, setResumo] = useState<ResumoPendencias>(RESUMO_VAZIO);
  const [lista, setLista] = useState<ItemOutboxVisivel[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<Error | null>(null);
  const montado = useRef(true);

  const carregarLista = useCallback(async () => {
    if (!comLista) return;
    try {
      const itens = await listarPendencias();
      if (montado.current) setLista(itens);
    } catch (e) {
      if (montado.current) setErro(comoErro(e));
    }
  }, [comLista]);

  const recarregar = useCallback(async () => {
    try {
      const novo = await contarPendencias();
      if (montado.current) {
        setResumo(novo);
        setErro(null);
      }
    } catch (e) {
      if (montado.current) setErro(comoErro(e));
    }
    await carregarLista();
    if (montado.current) setCarregando(false);
  }, [carregarLista]);

  useEffect(() => {
    montado.current = true;
    // Primeira leitura fora do corpo do efeito (o estado muda só no retorno).
    queueMicrotask(() => { void recarregar(); });

    let cancelar: (() => void) | undefined;
    try {
      cancelar = assinarPendencias((novo) => {
        if (!montado.current) return;
        setResumo(novo);
        void carregarLista();
      });
    } catch (e) {
      queueMicrotask(() => {
        if (montado.current) setErro(comoErro(e));
      });
    }

    return () => {
      montado.current = false;
      cancelar?.();
    };
  }, [recarregar, carregarLista]);

  return { resumo, lista, carregando, erro, recarregar };
}
