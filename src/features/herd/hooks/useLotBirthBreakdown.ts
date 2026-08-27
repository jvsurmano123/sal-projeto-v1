import { useState, useEffect } from 'react';
import { birthService, type LotBirthBreakdownItem } from '../services/birthService';

/**
 * Carrega o detalhamento de nascimentos de um lote (raça + sexo).
 * Quando `lotId` é null, retorna lista vazia.
 */
export function useLotBirthBreakdown(lotId: string | null) {
  const [breakdown, setBreakdown] = useState<LotBirthBreakdownItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!lotId) return;

    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await birthService.getLotBirthBreakdown(lotId);
        if (active) setBreakdown(data);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar detalhes');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [lotId]);

  return { breakdown, loading, error };
}
