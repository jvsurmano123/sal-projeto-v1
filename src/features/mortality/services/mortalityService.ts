import { supabase } from '../../../lib/supabase';
import { mortalitySync } from './mortalitySync';
import type { DeathRecord, DeathInput } from '../../../types';

export const mortalityService = {
  async registerDeath(
    farmId: string,
    input: DeathInput,
    registeredBy: string,
    registeredByName: string,
  ): Promise<{ success: boolean; code: string; message: string }> {
    if (!navigator.onLine) {
      await mortalitySync.addPendingDeath(farmId, input, registeredBy, registeredByName);
      return { success: true, code: 'MORTE_ENFILEIRADA', message: 'Morte salva localmente. Sera sincronizada quando houver conexao.' };
    }

    try {
      const idempotencyKey = crypto.randomUUID();
      const { data, error } = await supabase.rpc('registrar_morte', {
        p_farm_id: farmId,
        p_lot_id: input.lot_id,
        p_quantity: input.quantity,
        p_death_date: input.death_date,
        p_cause: input.cause,
        p_cause_details: input.cause_details || null,
        p_notes: input.notes || null,
        p_registered_by: registeredBy,
        p_registered_by_name: registeredByName,
        p_idempotency_key: idempotencyKey,
        p_breed_id: input.breed_id || null,
        p_sex: input.sex || null,
      });

      if (error) throw error;
      return data as any;
    } catch (err: any) {
      await mortalitySync.addPendingDeath(farmId, input, registeredBy, registeredByName);
      return { success: true, code: 'MORTE_ENFILEIRADA', message: 'Morte salva localmente. Sera sincronizada quando houver conexao.' };
    }
  },

  async listDeaths(farmId: string): Promise<DeathRecord[]> {
    const { data, error } = await supabase.rpc('listar_mortes', {
      p_farm_id: farmId,
    });

    if (error) throw error;
    if (!data || data.length === 0) return [];

    return data.map((row: any) => ({
      id: row.id,
      farm_id: row.farm_id,
      lot_id: row.lot_id,
      quantity: row.quantity,
      death_date: row.death_date,
      cause: row.cause,
      cause_details: row.cause_details,
      notes: row.notes,
      registered_by: row.registered_by,
      registered_by_name: row.registered_by_name,
      created_at: row.created_at,
      synced_at: row.synced_at,
      breed_id: row.breed_id,
      sex: row.sex,
      lots: row.lot_name ? {
        name: row.lot_name,
        pasture_id: row.lot_pasture_id,
      } : null,
    })) as DeathRecord[];
  },

  async revertDeath(deathId: string): Promise<{ success: boolean; code: string; message: string }> {
    const { data, error } = await supabase.rpc('reverter_morte', {
      p_morte_id: deathId,
    });

    if (error) throw error;
    return data as any;
  },

  syncPendingDeaths: () => mortalitySync.processQueue(),
  getPendingDeathsCount: () => mortalitySync.getPendingCount(),
};
