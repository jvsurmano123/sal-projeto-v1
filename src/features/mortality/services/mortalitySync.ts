import { get, update, del } from 'idb-keyval';
import { supabase } from '../../../lib/supabase';
import type { DeathInput } from '../../../types';

const PENDING_DEATHS_KEY = 'pending_deaths_queue';
const MAX_RETRIES = 5;
const BASE_RETRY_DELAY_MS = 30000;
const MAX_QUEUE_SIZE = 100;

export interface PendingDeath {
  id: string;
  farm_id: string;
  input: DeathInput;
  registered_by: string;
  registered_by_name: string;
  retryCount: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt: string;
}

function getRetryDelay(retryCount: number): number {
  const delay = BASE_RETRY_DELAY_MS * Math.pow(2, Math.min(retryCount, 5));
  const jitter = delay * 0.2 * Math.random();
  return Math.min(delay + jitter, 3600000);
}

function shouldRetry(item: PendingDeath): boolean {
  if ((item.retryCount || 0) >= MAX_RETRIES) return false;
  if (item.lastAttempt) {
    const lastAttempt = new Date(item.lastAttempt).getTime();
    const delay = getRetryDelay(item.retryCount || 0);
    if (Date.now() - lastAttempt < delay) return false;
  }
  return true;
}

export const mortalitySync = {
  async addPendingDeath(
    farmId: string,
    input: DeathInput,
    registeredBy: string,
    registeredByName: string,
  ): Promise<string> {
    const queue = await this.listPending();
    if (queue.length >= MAX_QUEUE_SIZE) {
      throw new Error(`Fila de sincronizacao cheia (${MAX_QUEUE_SIZE} itens).`);
    }

    const id = crypto.randomUUID();
    const newItem: PendingDeath = {
      id,
      farm_id: farmId,
      input,
      registered_by: registeredBy,
      registered_by_name: registeredByName,
      retryCount: 0,
      createdAt: new Date().toISOString(),
    };

    try {
      await update(PENDING_DEATHS_KEY, (val: any) => {
        const current = Array.isArray(val) ? val : [];
        if (current.some((item: PendingDeath) => item.id === id)) return current;
        return [...current, newItem];
      });
      return id;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'QuotaExceededError') {
        throw new Error('Armazenamento local cheio. Sincronize registros pendentes.');
      }
      throw err;
    }
  },

  async listPending(): Promise<PendingDeath[]> {
    try {
      const queue = await get<PendingDeath[]>(PENDING_DEATHS_KEY);
      return Array.isArray(queue) ? queue : [];
    } catch {
      return [];
    }
  },

  async removeFromQueue(id: string): Promise<void> {
    await update(PENDING_DEATHS_KEY, (val: any) => {
      const queue = Array.isArray(val) ? val : [];
      return queue.filter((item: PendingDeath) => item.id !== id);
    });
  },

  async clearQueue(): Promise<void> {
    await del(PENDING_DEATHS_KEY);
  },

  async syncPendingDeaths(): Promise<{ synced: number; failed: number }> {
    const queue = await this.listPending();
    if (queue.length === 0) return { synced: 0, failed: 0 };

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return { synced: 0, failed: queue.length };

    let synced = 0;
    let failed = 0;

    for (const item of queue) {
      if (!shouldRetry(item)) continue;

      try {
        const { data, error } = await supabase.rpc('registrar_morte', {
          p_farm_id: item.farm_id,
          p_lot_id: item.input.lot_id,
          p_quantity: item.input.quantity,
          p_death_date: item.input.death_date,
          p_cause: item.input.cause,
          p_cause_details: item.input.cause_details || null,
          p_notes: item.input.notes || null,
          p_registered_by: item.registered_by,
          p_registered_by_name: item.registered_by_name,
        });

        if (error) throw error;
        if (data?.success) {
          await this.removeFromQueue(item.id);
          synced++;
        } else {
          throw new Error(data?.message || 'Falha na sincronizacao');
        }
      } catch (err: any) {
        item.retryCount++;
        item.lastAttempt = new Date().toISOString();
        item.syncError = err.message || String(err);
        failed++;
      }
    }

    await update(PENDING_DEATHS_KEY, () => queue);

    return { synced, failed };
  },

  async getPendingCount(): Promise<number> {
    const queue = await this.listPending();
    return queue.length;
  },
};
