import { supabase } from '@/lib/supabase';
import { addToQueue, processQueue, type QueuedOperation, type QueueResult } from '@/lib/offlineQueue';

interface LotInput {
  name: string;
  animal_count: number;
  pasture_id: string | null;
  supplement_id: string | null;
  animal_category?: string;
  animal_sex?: string;
  average_weight_kg?: number;
  farm_id: string;
  breed_ids?: string[];
}

/**
 * Exclui um lote via RPC, removendo os vínculos dependentes
 * (nascimentos, detalhes e mortes). Lança erro amigável se bloqueado.
 */
async function excluirLote(lotId: string): Promise<void> {
  const { data, error } = await supabase.rpc('excluir_lote', {
    p_lot_id: lotId,
  });

  if (error) throw error;

  const result = data as { success: boolean; code: string; message: string } | null;
  if (!result?.success) {
    throw new Error(result?.message || 'Não foi possível excluir o lote.');
  }
}

export const herdService = {
  async create(farmId: string, lotData: Omit<LotInput, 'farm_id'>) {
    const cleanData = {
      ...lotData,
      id: crypto.randomUUID(),
      farm_id: farmId,
      pasture_id: lotData.pasture_id === '' ? null : lotData.pasture_id,
      supplement_id: lotData.supplement_id === '' ? null : lotData.supplement_id,
    };

    // Offline: enfileira para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('lot', 'upsert', cleanData);
      return { id: cleanData.id, offline: true };
    }

    // Online: insere diretamente no Supabase
    const { error } = await supabase.from('lots').insert(cleanData);
    if (error) throw error;
    return { id: cleanData.id, offline: false };
  },

  async update(farmId: string, lotId: string, lotData: Partial<Omit<LotInput, 'farm_id'>>) {
    // Strip joined objects (pastures, supplements) before update
    const sanitized: Record<string, unknown> = { ...lotData };
    delete sanitized.pastures;
    delete sanitized.supplements;
    if (sanitized.pasture_id === '') sanitized.pasture_id = null;
    if (sanitized.supplement_id === '') sanitized.supplement_id = null;

    // Offline: enfileira para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('lot', 'upsert', { ...sanitized, id: lotId, farm_id: farmId });
      return { id: lotId, offline: true };
    }

    // Online: atualiza diretamente no Supabase
    const { error } = await supabase.from('lots').update(sanitized).eq('id', lotId);
    if (error) throw error;
    return { id: lotId, offline: false };
  },

  async delete(farmId: string, lotId: string) {
    // Offline: enfileira a exclusão para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('lot', 'delete', { id: lotId, farm_id: farmId });
      return;
    }

    // Online: usa RPC que remove vínculos dependentes (nascimentos/mortes)
    await excluirLote(lotId);
  },

  async createBulk(farmId: string, lotsData: Omit<LotInput, 'farm_id'>[]) {
    const validLots = lotsData.filter(
      (l) => l.name && l.pasture_id && l.animal_count && l.animal_count > 0
    );

    if (validLots.length === 0) {
      throw new Error('Preencha os dados básicos (Nome, Pasto e Qtd) de pelo menos um lote.');
    }

    const lotsToInsert = validLots.map((l) => ({
      ...l,
      id: crypto.randomUUID(),
      farm_id: farmId,
      pasture_id: l.pasture_id === '' ? null : l.pasture_id,
      supplement_id: l.supplement_id === '' ? null : l.supplement_id,
    }));

    // Offline: enfileira cada lote para sincronização posterior
    if (!navigator.onLine) {
      for (const lot of lotsToInsert) {
        await addToQueue('lot', 'upsert', lot);
      }
      return { ids: lotsToInsert.map((l) => l.id), offline: true };
    }

    // Online: insere diretamente no Supabase
    const { error } = await supabase.from('lots').insert(lotsToInsert);
    if (error) throw error;
    return { ids: lotsToInsert.map((l) => l.id), offline: false };
  },

  /**
   * Sincroniza todas as operações pendentes de lotes da fila offline.
   * Processa apenas a entidade 'lot', sem afetar outras entidades.
   */
  async syncOfflineQueue(): Promise<QueueResult> {
    return processQueue(async (op: QueuedOperation): Promise<boolean> => {
      if (op.entity !== 'lot') return false;

      if (op.action === 'upsert') {
        const { error } = await supabase
          .from('lots')
          .upsert(op.payload, { onConflict: 'id' });
        if (error) throw error;
        return true;
      }

      if (op.action === 'delete') {
        const id = op.payload.id as string;
        const { error } = await supabase.from('lots').delete().eq('id', id);
        if (error) throw error;
        return true;
      }

      return false;
    }, 'lot');
  },
};
