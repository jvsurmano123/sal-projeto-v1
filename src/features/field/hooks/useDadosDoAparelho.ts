/**
 * Estado dos dados de campo guardados no aparelho (banco local), para as telas
 * de campo (Pastos, Modo Campo, Transferência):
 * - `escopo` para os hooks de leitura e para o `SeloIdadeDados`;
 * - `semDadosLocais`: o aparelho nunca recebeu o pacote E está sem internet
 *   (a tela mostra "Sem dados do campo neste aparelho. Conecte-se para preparar.");
 * - `refresh()`: baixa o pacote de novo (`atualizar({ forcar: true })`). Chamadas
 *   simultâneas (ex.: `Promise.all([refreshPastos(), refreshLotes()])`) viram uma
 *   só ida ao servidor.
 */
import { aparelhoSemDados } from '@/lib/semDadosDoCampo';
import { useCallback, useRef, useSyncExternalStore } from 'react';
import { usePacoteDeCampo } from '@/hooks/usePacoteDeCampo';
import type { Escopo, MetaEscopo } from '@/lib/bancoLocal';
import type { Profile } from '@/types';

function assinarConexao(avisar: () => void): () => void {
  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
}

const lerConexao = () => (typeof navigator === 'undefined' ? true : navigator.onLine);

/** `navigator.onLine`, atualizado nos eventos `online`/`offline`. */
export function useConectado(): boolean {
  return useSyncExternalStore(assinarConexao, lerConexao, () => true);
}

export interface DadosDoAparelho {
  escopo: Escopo | null;
  meta: MetaEscopo | undefined;
  carregandoMeta: boolean;
  online: boolean;
  /** Sem pacote neste aparelho e sem internet para baixar. */
  semDadosLocais: boolean;
  atualizando: boolean;
  /** Baixa o pacote de campo de novo. Nunca lança (o erro vai para o console). */
  refresh: () => Promise<void>;
}

export function useDadosDoAparelho(profile: Profile | null | undefined): DadosDoAparelho {
  const pacote = usePacoteDeCampo(profile ?? null);
  const online = useConectado();
  const { atualizar } = pacote;

  const emAndamento = useRef<Promise<void> | null>(null);
  const refresh = useCallback(() => {
    if (emAndamento.current) return emAndamento.current;
    const promessa: Promise<void> = Promise.resolve()
      .then(() => atualizar({ forcar: true }))
      .then(
        () => undefined,
        (err: unknown) => {
          console.warn('[Campo] Não foi possível atualizar os dados do aparelho:', err);
        },
      )
      .finally(() => {
        if (emAndamento.current === promessa) emAndamento.current = null;
      });
    emAndamento.current = promessa;
    return promessa;
  }, [atualizar]);

  const semDadosLocais = aparelhoSemDados({
    temEscopo: !!pacote.escopo,
    carregandoMeta: pacote.carregandoMeta,
    meta: pacote.meta,
    online,
    atualizando: pacote.atualizando,
  });

  return {
    escopo: pacote.escopo,
    meta: pacote.meta,
    carregandoMeta: pacote.carregandoMeta,
    online,
    semDadosLocais,
    atualizando: pacote.atualizando,
    refresh,
  };
}
