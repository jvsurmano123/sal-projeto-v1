import { useCallback, useEffect, useRef, useState } from 'react';
import { TAMANHO_PAGINA_TRANSFERENCIAS, TransferService } from '@/services/transferService';
import type { Transferencia } from '@/types';

/**
 * Histórico de transferências da fazenda, em páginas (as mais recentes primeiro).
 * `carregarMais` busca a página seguinte; `temMais` diz se ainda pode haver mais.
 */
export function useTransferHistory(farmId: string | null | undefined) {
  const [transferencias, setTransferencias] = useState<Transferencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [temMais, setTemMais] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Só a busca mais recente atualiza a tela (troca de fazenda no meio). */
  const buscaRef = useRef(0);

  const carregarTransferencias = useCallback(async () => {
    const busca = ++buscaRef.current;
    if (!farmId) {
      setTransferencias([]);
      setTemMais(false);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const data = await TransferService.listarTransferencias({ farmId });
      if (busca !== buscaRef.current) return;
      setTransferencias(data);
      setTemMais(data.length >= TAMANHO_PAGINA_TRANSFERENCIAS);
    } catch (err: unknown) {
      if (busca !== buscaRef.current) return;
      setError(err instanceof Error && err.message ? err.message : 'Erro ao carregar transferências');
    } finally {
      if (busca === buscaRef.current) setLoading(false);
    }
  }, [farmId]);

  const carregarMais = useCallback(async () => {
    const ultima = transferencias[transferencias.length - 1];
    if (!farmId || !ultima?.created_at) return;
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
  }, [farmId, transferencias]);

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
    refresh: carregarTransferencias,
  };
}
