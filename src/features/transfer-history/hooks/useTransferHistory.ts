import { useCallback, useEffect, useRef, useState } from 'react';
import { TAMANHO_PAGINA_TRANSFERENCIAS, TransferService } from '@/services/transferService';
import { escopoDe, lerTabela } from '@/lib/bancoLocal';
import type { Transferencia } from '@/types';

/** Aviso mostrado quando a lista vem do banco local (offline ou erro de rede). */
export const AVISO_HISTORICO_DO_APARELHO =
  'Mostrando as transferências dos últimos 90 dias salvas no aparelho';

/** Erro de conexão (fetch que não chegou ao servidor), e não recusa do servidor. */
export function ehErroDeRede(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const mensagem =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err ?? '');
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected|abort|timeout|timed out/i.test(
    mensagem,
  );
}

/** Transferências do pacote de campo (janela de 90 dias), as mais recentes primeiro. */
async function transferenciasDoAparelho(farmId: string, userId: string): Promise<Transferencia[]> {
  const linhas = await lerTabela('transferencias', escopoDe(farmId, userId));
  return linhas
    .filter((t) => t.farm_id === farmId)
    .map((t) => {
      const copia: Partial<typeof t> = { ...t };
      delete copia.escopo;
      return copia as Transferencia;
    })
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}

/**
 * Histórico de transferências da fazenda, em páginas (as mais recentes primeiro).
 * `carregarMais` busca a página seguinte; `temMais` diz se ainda pode haver mais.
 *
 * Online, pagina no servidor. Offline (ou com erro de rede), mostra as
 * transferências do pacote de campo salvas no aparelho (últimos 90 dias) e
 * `doAparelho` fica `true` (a tela mostra `AVISO_HISTORICO_DO_APARELHO`).
 */
export function useTransferHistory(farmId: string | null | undefined, userId?: string | null) {
  const [transferencias, setTransferencias] = useState<Transferencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [temMais, setTemMais] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doAparelho, setDoAparelho] = useState(false);
  /** Só a busca mais recente atualiza a tela (troca de fazenda no meio). */
  const buscaRef = useRef(0);

  const carregarTransferencias = useCallback(async () => {
    const busca = ++buscaRef.current;
    if (!farmId) {
      setTransferencias([]);
      setTemMais(false);
      setDoAparelho(false);
      setLoading(false);
      return;
    }

    const usarAparelho = async (): Promise<boolean> => {
      if (!userId) return false;
      const locais = await transferenciasDoAparelho(farmId, userId);
      if (busca !== buscaRef.current) return true;
      setTransferencias(locais);
      setTemMais(false);
      setDoAparelho(true);
      setError(null);
      return true;
    };

    try {
      setLoading(true);
      setError(null);
      if (typeof navigator !== 'undefined' && !navigator.onLine && (await usarAparelho())) return;

      const data = await TransferService.listarTransferencias({ farmId });
      if (busca !== buscaRef.current) return;
      setTransferencias(data);
      setTemMais(data.length >= TAMANHO_PAGINA_TRANSFERENCIAS);
      setDoAparelho(false);
    } catch (err: unknown) {
      if (busca !== buscaRef.current) return;
      if (ehErroDeRede(err)) {
        try {
          if (await usarAparelho()) return;
        } catch (erroLocal) {
          console.error('[Histórico] Erro ao ler transferências do aparelho:', erroLocal);
        }
      }
      setError(err instanceof Error && err.message ? err.message : 'Erro ao carregar transferências');
    } finally {
      if (busca === buscaRef.current) setLoading(false);
    }
  }, [farmId, userId]);

  const carregarMais = useCallback(async () => {
    const ultima = transferencias[transferencias.length - 1];
    if (!farmId || !ultima?.created_at || doAparelho) return;
    const busca = buscaRef.current;
    try {
      setCarregandoMais(true);
      const data = await TransferService.listarTransferencias({
        farmId,
        antesDe: ultima.created_at,
      });
      if (busca !== buscaRef.current) return;
      setTransferencias((atual) => {
        const ids = new Set(atual.map((t) => t.id));
        return [...atual, ...data.filter((t) => !ids.has(t.id))];
      });
      setTemMais(data.length >= TAMANHO_PAGINA_TRANSFERENCIAS);
    } catch (err: unknown) {
      if (busca !== buscaRef.current) return;
      setError(err instanceof Error && err.message ? err.message : 'Erro ao carregar transferências');
    } finally {
      setCarregandoMais(false);
    }
  }, [farmId, transferencias, doAparelho]);

  useEffect(() => {
    carregarTransferencias();
  }, [carregarTransferencias]);

  return {
    transferencias,
    loading,
    error,
    temMais,
    carregandoMais,
    carregarMais,
    /** A lista veio do banco local (offline ou erro de rede). */
    doAparelho,
    aviso: doAparelho ? AVISO_HISTORICO_DO_APARELHO : null,
    refresh: carregarTransferencias,
  };
}
