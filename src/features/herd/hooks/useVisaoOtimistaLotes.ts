import { useEffect, useState } from 'react';
import { aplicarVisaoOtimista, assinarPendencias } from '@/lib/outbox';

type LoteBase = { id: string; animal_count?: number | null; _pendentes?: string[] };

/**
 * Lotes como o aparelho os enxerga agora: os do servidor/cache mais o que
 * ainda está na outbox (mortes e nascimentos já descontados/somados, lotes
 * criados offline incluídos, lotes excluídos offline escondidos, edições
 * aplicadas). Use para TELAS e VALIDAÇÕES de rebanho (ex.: "quantidade excede
 * os animais do lote" precisa enxergar a morte lançada offline há pouco).
 *
 * Recalcula a cada mudança da outbox. Enquanto a visão dos lotes atuais não
 * fica pronta (ou se a outbox não responder), devolve os lotes como vieram:
 * com o banco local ligado, os efeitos já estão gravados nas linhas.
 */
export function useVisaoOtimistaLotes<L extends LoteBase>(lotes: L[]): L[] {
  const [calculada, setCalculada] = useState<{ base: L[]; visao: L[] } | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    try {
      return assinarPendencias(() => setVersao((v) => v + 1));
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const resultado = await aplicarVisaoOtimista(lotes);
        if (ativo) setCalculada({ base: lotes, visao: resultado });
      } catch {
        if (ativo) setCalculada({ base: lotes, visao: lotes });
      }
    })();
    return () => {
      ativo = false;
    };
  }, [lotes, versao]);

  return calculada && calculada.base === lotes ? calculada.visao : lotes;
}
