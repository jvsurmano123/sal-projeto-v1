import { useLiveQuery } from 'dexie-react-hooks';
import type { Escopo } from '@/lib/bancoLocal';
import { birthService, type DadosNascimentosDoLote } from '../services/birthService';

const VAZIO: DadosNascimentosDoLote = { breakdown: [], primeiroNascimento: null, primeiroNascimentoPorGrupo: {} };

/**
 * Detalhamento de nascimentos de um lote (raça + sexo), lido do banco local.
 * Atualiza sozinho quando chega um pacote novo. Sem `lotId`, lista vazia.
 */
export function useLotBirthBreakdown(escopo: Escopo | null, lotId: string | null) {
  const dados = useLiveQuery(
    () => (lotId ? birthService.getLotBirthData(escopo, lotId) : Promise.resolve(VAZIO)),
    [escopo, lotId],
  );
  return { breakdown: (dados ?? VAZIO).breakdown, primeiroNascimento: (dados ?? VAZIO).primeiroNascimento, primeiroNascimentoPorGrupo: (dados ?? VAZIO).primeiroNascimentoPorGrupo, loading: dados === undefined, error: null as string | null };
}
