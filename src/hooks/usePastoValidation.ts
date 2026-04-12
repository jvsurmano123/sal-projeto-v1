import { useState, useCallback, useEffect } from 'react';
import { PastoService } from '../services/pastoService';
import { supabase } from '../lib/supabase';

export interface PastoValidationState {
  isBloqueado: boolean;
  bloqueadoPor?: string;
  expiraEm?: string;
  isPastoAtivo: boolean | null;
  isLoading: boolean;
  error: string | null;
}

export function usePastoValidation(pastureId: string | null): PastoValidationState & {
  verificarBloqueio: () => Promise<void>;
  isPastoDisponivelParaOrigem: () => Promise<boolean>;
} {
  const [state, setState] = useState<PastoValidationState>({
    isBloqueado: false,
    isPastoAtivo: null,
    isLoading: false,
    error: null,
  });

  const verificarBloqueio = useCallback(async () => {
    if (!pastureId) return;
    setState((s) => ({ ...s, isLoading: true, error: null }));
    try {
      const bloqueio = await PastoService.verificarBloqueio(pastureId);
      setState({
        isBloqueado: bloqueio.bloqueado,
        bloqueadoPor: bloqueio.bloqueadoPor,
        expiraEm: bloqueio.expiraEm,
        isPastoAtivo: true,
        isLoading: false,
        error: null,
      });
    } catch (err: any) {
      setState({
        isBloqueado: false,
        isPastoAtivo: null,
        isLoading: false,
        error: err.message || 'Erro ao verificar bloqueio',
      });
    }
  }, [pastureId]);

  const isPastoDisponivelParaOrigem = useCallback(async (): Promise<boolean> => {
    if (!pastureId) return false;
    try {
      const bloqueio = await PastoService.verificarBloqueio(pastureId);
      if (bloqueio.bloqueado) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }, [pastureId]);

  useEffect(() => {
    if (!pastureId) {
      setState({
        isBloqueado: false,
        isPastoAtivo: null,
        isLoading: false,
        error: null,
      });
      return;
    }
    verificarBloqueio();
  }, [pastureId, verificarBloqueio]);

  // Subscribe to real-time changes for pasture_bloqueios
  useEffect(() => {
    if (!pastureId) return;

    const channel = supabase
      .channel(`pasto-bloqueio-${pastureId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'pasture_bloqueios',
          filter: `pasture_id=eq.${pastureId}`,
        },
        () => {
          verificarBloqueio();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [pastureId, verificarBloqueio]);

  return {
    ...state,
    verificarBloqueio,
    isPastoDisponivelParaOrigem,
  };
}
