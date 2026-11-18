/**
 * Estado do banco local para as telas de rebanho, mortes e nascimentos.
 *
 * As telas leem tudo do banco local (pacote de campo). Este hook junta o que
 * todas precisam: o escopo do perfil, se o primeiro pacote ainda está chegando,
 * se o aparelho não tem dados (sem pacote e sem conseguir baixar) e a função de
 * recarregar, que baixa o pacote de novo depois de uma gravação online.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { useEscopo } from '@/hooks/useBancoLocal';
import { metaSemConteudo } from '@/lib/bancoLocal';
import { usePacoteDeCampo } from '@/hooks/usePacoteDeCampo';
import type { Profile } from '@/types';

function assinarConexao(avisar: () => void): () => void {
  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
}

/** `true` quando o aparelho está sem conexão (acompanha os eventos online/offline). */
export function useSemConexao(): boolean {
  return useSyncExternalStore(
    assinarConexao,
    () => !navigator.onLine,
    () => false,
  );
}

export function useEstadoDoCampo(profile: Profile | null) {
  const escopo = useEscopo(profile);
  const { meta, carregandoMeta, atualizando, atualizar } = usePacoteDeCampo(profile);

  // Sem pacote, ou pacote gravado sem nenhuma linha (ex.: servidor devolveu tudo vazio num aparelho virgem)
  const semPacote = !!escopo && !carregandoMeta && (!meta || metaSemConteudo(meta));

  /** Baixa o pacote de novo (ex.: depois de criar ou editar um lote online). */
  const recarregar = useCallback(async (): Promise<void> => {
    try {
      await atualizar({ forcar: true });
    } catch (err) {
      // Sem conexão ou servidor fora: a tela segue com os dados que já tem.
      console.warn('Não foi possível atualizar o pacote de campo:', err);
    }
  }, [atualizar]);

  return {
    escopo,
    meta,
    /** Lendo a meta do IndexedDB, ou baixando o primeiro pacote (ainda sem meta). */
    aguardandoPacote: !!escopo && (carregandoMeta || (!meta && atualizando)),
    /** Nunca recebeu pacote e não está baixando: mostrar o aviso no lugar da lista vazia. */
    semDadosLocais: semPacote && !atualizando,
    recarregar,
  };
}
