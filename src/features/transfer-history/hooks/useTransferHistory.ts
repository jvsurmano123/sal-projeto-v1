import { useState, useEffect } from 'react';
import { TransferService } from '@/services/transferService';
import type { Transferencia } from '@/types';

export function useTransferHistory() {
  const [transferencias, setTransferencias] = useState<Transferencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const carregarTransferencias = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await TransferService.listarTransferencias();
      setTransferencias(data);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'Erro ao carregar transferências');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarTransferencias();
  }, []);

  return {
    transferencias,
    loading,
    error,
    refresh: carregarTransferencias,
  };
}
