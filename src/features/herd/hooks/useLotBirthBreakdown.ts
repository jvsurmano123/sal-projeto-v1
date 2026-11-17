import { useLiveQuery } from 'dexie-react-hooks';
import type { Escopo } from '@/lib/bancoLocal';
import { birthService, type LotBirthBreakdownItem } from '../services/birthService';

const VAZIO: LotBirthBreakdownItem[] = [];

/**
 * Detalhamento de nascimentos de um lote (raça + sexo), lido do banco local.
 * Atualiza sozinho quando chega um pacote novo. Sem `lotId`, lista vazia.
 */
export function useLotBirthBreakdown(escopo: Escopo | null, lotId: string | null) {
  const breakdown = useLiveQuery(
    () => (lotId ? birthService.getLotBirthBreakdown(escopo, lotId) : Promise.resolve(VAZIO)),
    [escopo, lotId],
  );
  return { breakdown: breakdown ?? VAZIO, loading: breakdown === undefined, error: null as string | null };
}
