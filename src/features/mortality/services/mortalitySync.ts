import { supabase } from '@/lib/supabase';
import { SyncEngine, type SyncEngineItem } from '@/lib/SyncEngine';
import type { DeathInput } from '@/types';

export interface PendingDeath extends SyncEngineItem {
  farm_id: string;
  input: DeathInput;
  registered_by: string;
  registered_by_name: string;
  idempotency_key: string;
}

export class MortalitySyncEngine extends SyncEngine<PendingDeath> {
  private static _instance: MortalitySyncEngine;

  static getInstance(): MortalitySyncEngine {
    if (!this._instance) {
      this._instance = new MortalitySyncEngine();
    }
    return this._instance;
  }

  private constructor() {
    super({
      storageKey: 'pending_deaths_queue',
      maxRetries: 5,
      baseRetryMs: 30000,
      maxRetryMs: 3_600_000,
      maxQueueSize: 100,
      initialSyncOnLoad: true,
    });
  }

  async addPendingDeath(
    farmId: string,
    input: DeathInput,
    registeredBy: string,
    registeredByName: string,
  ): Promise<string> {
    const id = crypto.randomUUID();
    const idempotencyKey = crypto.randomUUID();
    const item: PendingDeath = {
      id,
      farm_id: farmId,
      input,
      registered_by: registeredBy,
      registered_by_name: registeredByName,
      idempotency_key: idempotencyKey,
      retryCount: 0,
      createdAt: new Date().toISOString(),
    };

    return this.addItem(item);
  }

  protected async syncItem(item: PendingDeath): Promise<boolean> {
    const { error } = await supabase.rpc('registrar_morte', {
      p_farm_id: item.farm_id,
      p_lot_id: item.input.lot_id,
      p_quantity: item.input.quantity,
      p_death_date: item.input.death_date,
      p_cause: item.input.cause,
      p_cause_details: item.input.cause_details || null,
      p_notes: item.input.notes || null,
      p_registered_by: item.registered_by,
      p_registered_by_name: item.registered_by_name,
      p_idempotency_key: item.idempotency_key,
      p_breed_id: item.input.breed_id || null,
      p_sex: item.input.sex || null,
    });

    if (error) throw error;
    return true;
  }
}

export const mortalitySync = MortalitySyncEngine.getInstance();
