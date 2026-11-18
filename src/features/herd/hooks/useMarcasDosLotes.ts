import { useEffect, useState } from 'react';
import { assinarPendencias, efeitosPendentes, listarPendencias } from '@/lib/outbox';
import { calcularMarcasDosLotes, type MarcaDoLote } from '../utils/marcasDosLotes';

export interface MarcasDosLotes {
  marcas: ReadonlyMap<string, MarcaDoLote>;
  /** Lançamentos pendentes PARADOS por outro que foi recusado: não entram na contagem de animais. */
  parados: number;
}

const VAZIO: MarcasDosLotes = { marcas: new Map(), parados: 0 };

/** Marca de cada lote com lançamento pendente ou com problema na outbox (atualiza a cada mudança da fila). */
export function useMarcasDosLotes(): MarcasDosLotes {
  const [marcas, setMarcas] = useState<MarcasDosLotes>(VAZIO);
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
        if (ativo) setMarcas({ marcas: calcularMarcasDosLotes(itens, efeitos), parados: itens.filter((i) => i.estado !== 'falhou' && i.bloqueadoPor).length });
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
