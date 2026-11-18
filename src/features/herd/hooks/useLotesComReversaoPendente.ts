import { useEffect, useState } from 'react';
import { assinarPendencias } from '@/lib/outbox';
import { lotesComReversaoDeNascimentoPendente } from '../services/birthService';

/** ids dos lotes que têm uma reversão de nascimento ainda na outbox; atualiza sozinho. */
export function useLotesComReversaoPendente(): Set<string> {
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      try {
        const lista = await lotesComReversaoDeNascimentoPendente();
        if (ativo) setIds(lista);
      } catch {
        // Outbox indisponível: sem marca
      }
    };
    carregar();
    let cancelar = () => {};
    try {
      cancelar = assinarPendencias(() => { carregar(); });
    } catch {
      // Outbox indisponível: sem atualização automática
    }
    return () => {
      ativo = false;
      cancelar();
    };
  }, []);
  return ids;
}
