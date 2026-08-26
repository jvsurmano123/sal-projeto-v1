import { useState, useEffect } from 'react';
import { getQueue, type QueuedOperation } from '@/lib/offlineQueue';

/**
 * Lê as operações pendentes da fila offline (localStorage) de forma reativa.
 * Re-renderiza quando a fila muda (eventos `offline-queue:changed` / `offline-queue:completed`).
 *
 * @param entity - (opcional) Filtra por entidade (ex: 'lot', 'supplement').
 * @param farmId - (opcional) Filtra por farm_id presente no payload.
 */
export function useOfflineQueue(
  entity?: string,
  farmId?: string,
): QueuedOperation[] {
  const [items, setItems] = useState<QueuedOperation[]>([]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const queue = await getQueue();
      if (!active) return;
      setItems(
        queue.filter((op) => {
          if (entity && op.entity !== entity) return false;
          if (farmId && op.payload?.farm_id !== farmId) return false;
          return true;
        }),
      );
    };

    const handleChanged = () => {
      load();
    };

    load();

    window.addEventListener('offline-queue:changed', handleChanged);
    window.addEventListener('offline-queue:completed', handleChanged);
    return () => {
      active = false;
      window.removeEventListener('offline-queue:changed', handleChanged);
      window.removeEventListener('offline-queue:completed', handleChanged);
    };
  }, [entity, farmId]);

  return items;
}
