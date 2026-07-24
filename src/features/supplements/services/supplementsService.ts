import { supabase } from '@/lib/supabase';
import { addToQueue } from '@/lib/offlineQueue';

export const supplementsService = {
  /**
   * Cria um novo suplemento.
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async create(farmId: string, name: string, consumptionGDay: number) {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('supplement', 'upsert', {
        id: crypto.randomUUID(),
        name,
        consumption_g_day: consumptionGDay,
        farm_id: farmId,
      });
      return;
    }

    // Online: salva diretamente no Supabase
    const { error } = await supabase.from('supplements').insert({
      name,
      consumption_g_day: consumptionGDay,
      farm_id: farmId
    });
    if (error) throw error;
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
  }
};
