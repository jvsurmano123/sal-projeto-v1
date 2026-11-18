import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Escopo } from '@/lib/bancoLocal';
import { assinarPendencias } from '@/lib/outbox';
import {
  birthService,
  nascimentosPendentes,
  reversoesDeNascimentoPendentes,
  type DadosNascimentosDoLote,
  type ExtrasDaOutboxParaComposicao,
} from '../services/birthService';

const VAZIO: DadosNascimentosDoLote = { breakdown: [], primeiroNascimento: null, primeiroNascimentoPorGrupo: {} };

/** Nascimentos e reversões ainda na outbox; atualiza a cada mudança da fila. `null` = ainda lendo. */
function useExtrasDaOutbox(): ExtrasDaOutboxParaComposicao | null {
  const [extras, setExtras] = useState<ExtrasDaOutboxParaComposicao | null>(null);
  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      try {
        const [pendentes, revertidos] = await Promise.all([nascimentosPendentes(), reversoesDeNascimentoPendentes()]);
        if (ativo) setExtras({ pendentes, revertidos });
      } catch {
        // Outbox indisponível: compõe só pelo banco local
        if (ativo) setExtras({ pendentes: [], revertidos: new Set() });
      }
    };
    carregar();
    let cancelar = () => {};
    try {
      cancelar = assinarPendencias(() => { carregar(); });
    } catch {
      // sem atualização automática
    }
    return () => {
      ativo = false;
      cancelar();
    };
  }, []);
  return extras;
}

/**
 * Detalhamento de nascimentos de um lote (raça + sexo), lido do banco local e
 * completado pela outbox (nascimentos lançados e reversões ainda não enviados,
 * como a visão otimista do rebanho). Atualiza sozinho quando chega pacote novo
 * ou a fila muda. Sem `lotId`, lista vazia.
 */
export function useLotBirthBreakdown(escopo: Escopo | null, lotId: string | null) {
  const extras = useExtrasDaOutbox();
  const dados = useLiveQuery(
    () => (lotId && extras ? birthService.getLotBirthData(escopo, lotId, extras) : Promise.resolve(lotId ? undefined : VAZIO)),
    [escopo, lotId, extras],
  );
  const d = dados ?? VAZIO;
  return { breakdown: d.breakdown, primeiroNascimento: d.primeiroNascimento, primeiroNascimentoPorGrupo: d.primeiroNascimentoPorGrupo, loading: dados === undefined, error: null as string | null };
}
