import { useEffect, useState } from 'react';
import { assinarPendencias, efeitosPendentes, listarPendencias } from '@/lib/outbox';
import { calcularMarcasDosLotes, type MarcaDoLote } from '../utils/marcasDosLotes';

const VAZIO: ReadonlyMap<string, MarcaDoLote> = new Map();

/** Marca de cada lote com lançamento pendente ou com problema na outbox (atualiza a cada mudança da fila). */
export function useMarcasDosLotes(): ReadonlyMap<string, MarcaDoLote> {
  const [marcas, setMarcas] = useState<ReadonlyMap<string, MarcaDoLote>>(VAZIO);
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
        const [itens, efeitos] = await Promise.all([listarPendencias(), efeitosPendentes({ incluirFalhos: true })]);
        if (ativo) setMarcas(calcularMarcasDosLotes(itens, efeitos as Array<(typeof efeitos)[number] & { itemId: string }>));
      } catch {
        if (ativo) setMarcas(VAZIO);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [versao]);

  return marcas;
}
