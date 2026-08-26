import { supabase } from '@/lib/supabase';
import { addToQueue, processQueue, type QueuedOperation, type QueueResult } from '@/lib/offlineQueue';

export const supplementsService = {
  /**
   * Cria um novo suplemento.
   * Se estiver offline, enfileira para sincronização posterior.
   * @returns o suplemento criado (com `offline: true` se ficou pendente)
   */
  async create(farmId: string, name: string, consumptionGDay: number) {
    const id = crypto.randomUUID();
    const payload = {
      id,
      name,
      consumption_g_day: consumptionGDay,
      farm_id: farmId,
    };

    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('supplement', 'upsert', payload);
      return { ...payload, offline: true };
    }

    // Online: salva diretamente no Supabase
    const { error } = await supabase.from('supplements').insert(payload);
    if (error) throw error;
    return { ...payload, offline: false };
  },

  /**
   * Exclui um suplemento.
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async delete(id: string) {
    // Offline: enfileira a exclusão
    if (!navigator.onLine) {
      await addToQueue('supplement', 'delete', { id });
      return;
    }

    // Online: deleta diretamente no Supabase
    const { error } = await supabase.from('supplements').delete().eq('id', id);
    if (error) throw error;
  },

  /**
   * Sincroniza todas as operações pendentes de suplementos da fila offline.
   * Processa apenas a entidade 'supplement', sem afetar outras entidades.
   */
  async syncOfflineQueue(): Promise<QueueResult> {
    return processQueue(async (op: QueuedOperation): Promise<boolean> => {
      if (op.entity !== 'supplement') return false;

      if (op.action === 'upsert') {
        const { error } = await supabase
          .from('supplements')
          .upsert(op.payload, { onConflict: 'id' });
        if (error) throw error;
        return true;
      }

      if (op.action === 'delete') {
        const id = op.payload.id as string;
        const { error } = await supabase.from('supplements').delete().eq('id', id);
        if (error) throw error;
        return true;
      }

      return false;
    }, 'supplement');
  },
};
