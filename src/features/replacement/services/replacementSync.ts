import { get, update, del } from 'idb-keyval';
import { supabase } from '@/lib/supabase';
import type { ReplacementData } from '@/types';

const PENDING_REPLACEMENTS_KEY = 'pending_replacements_queue';
const MAX_RETRIES = 5;
const BASE_RETRY_DELAY_MS = 30000;
const MAX_QUEUE_SIZE = 100;

export interface PendingReplacement {
  id: string;
  farm_id: string;
  retiro_id: string;
  year: number;
  month: number;
  num_animals: number;
  avg_price_arroba?: number;
  avg_weight_kg?: number;
  price_per_kg?: number;
  freight_cost?: number;
  commission_cost?: number;
  retryCount: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt: string;
}

/** Valida campos obrigatórios antes de enfileirar */
function validatePendingReplacement(
  data: Omit<PendingReplacement, 'id' | 'retryCount' | 'lastAttempt' | 'syncError' | 'createdAt'>,
): string | null {
  if (!data.farm_id) return 'Fazenda não identificada';
  if (!data.retiro_id) return 'Retiro é obrigatório';
  if (!data.year || data.year < 2000 || data.year > 2100) return 'Ano inválido';
  if (!data.month || data.month < 1 || data.month > 12) return 'Mês inválido';
  if (!data.num_animals || data.num_animals <= 0) return 'Quantidade de animais deve ser positiva';
  if (data.num_animals > 100000) return 'Quantidade de animais excede limite máximo (100.000)';
  return null;
}

/** Anti-duplicação: mesma fazenda + retiro + mês/ano nos últimos 10s */
function hasDuplicate(queue: PendingReplacement[], data: Partial<PendingReplacement>): boolean {
  const now = Date.now();
  return queue.some((item) => {
    if (item.farm_id !== data.farm_id) return false;
    if (item.retiro_id !== data.retiro_id) return false;
    if (item.year !== data.year) return false;
    if (item.month !== data.month) return false;
    if (!item.createdAt) return false;
    return now - new Date(item.createdAt).getTime() < 10000;
  });
}

function getRetryDelay(retryCount: number): number {
  const delay = BASE_RETRY_DELAY_MS * Math.pow(2, Math.min(retryCount, 5));
  const jitter = delay * 0.2 * Math.random();
  return Math.min(delay + jitter, 3600000);
}

function shouldRetry(item: PendingReplacement): boolean {
  if ((item.retryCount || 0) >= MAX_RETRIES) return false;
  if (item.lastAttempt) {
    const lastAttempt = new Date(item.lastAttempt).getTime();
    const delay = getRetryDelay(item.retryCount || 0);
    if (Date.now() - lastAttempt < delay) return false;
  }
  return true;
}

export const replacementSync = {
  /**
   * Adiciona um registro de reposição à fila offline.
   * Valida campos, verifica duplicatas e respeita MAX_QUEUE_SIZE.
   * Gera UUID como PK para idempotência na sincronização.
   */
  async addPendingReplacement(data: Partial<ReplacementData> & { farm_id: string }): Promise<string> {
    const validationError = validatePendingReplacement({
      farm_id: data.farm_id,
      retiro_id: data.retiro_id!,
      year: data.year!,
      month: data.month!,
      num_animals: data.num_animals!,
      avg_price_arroba: data.avg_price_arroba,
      avg_weight_kg: data.avg_weight_kg,
      price_per_kg: data.price_per_kg,
      freight_cost: data.freight_cost,
      commission_cost: data.commission_cost,
    });
    if (validationError) throw new Error(validationError);

    const queue = await this.listPending();

    // Anti-duplicação: se um item idêntico foi adicionado nos últimos 10s, retorna o id existente
    if (hasDuplicate(queue, data)) {
      console.warn('[replacementSync] Duplicata detectada na fila, ignorando');
      const dup = queue.find(
        (item) =>
          item.farm_id === data.farm_id &&
          item.retiro_id === data.retiro_id &&
          item.year === data.year &&
          item.month === data.month,
      );
      if (dup) return dup.id;
    }

    if (queue.length >= MAX_QUEUE_SIZE) {
      throw new Error(`Fila de sincronização cheia (${MAX_QUEUE_SIZE} itens). Sincronize antes de adicionar mais.`);
    }

    const id = (data as any).id || crypto.randomUUID();
    const newItem: PendingReplacement = {
      id,
      farm_id: data.farm_id,
      retiro_id: data.retiro_id!,
      year: data.year!,
      month: data.month!,
      num_animals: data.num_animals!,
      avg_price_arroba: data.avg_price_arroba,
      avg_weight_kg: data.avg_weight_kg,
      price_per_kg: data.price_per_kg,
      freight_cost: data.freight_cost,
      commission_cost: data.commission_cost,
      retryCount: 0,
      createdAt: new Date().toISOString(),
    };

    try {
      await update(PENDING_REPLACEMENTS_KEY, (val: any) => {
        const current = Array.isArray(val) ? val : [];
        if (current.some((item: PendingReplacement) => item.id === id)) return current;
        return [...current, newItem];
      });
      window.dispatchEvent(new CustomEvent('replacement:queued', { detail: { id } }));
      return id;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'QuotaExceededError') {
        throw new Error('Armazenamento local cheio. Sincronize registros pendentes.');
      }
      throw err;
    }
  },

  /** Retorna todos os itens pendentes da fila offline */
  async listPending(): Promise<PendingReplacement[]> {
    try {
      const queue = await get<PendingReplacement[]>(PENDING_REPLACEMENTS_KEY);
      return Array.isArray(queue) ? queue : [];
    } catch {
      return [];
    }
  },

  /** Remove um item da fila pelo ID */
  async removeFromQueue(id: string): Promise<void> {
    await update(PENDING_REPLACEMENTS_KEY, (val: any) => {
      const queue = Array.isArray(val) ? val : [];
      return queue.filter((item: PendingReplacement) => item.id !== id);
    });
  },

  /** Limpa toda a fila */
  async clearQueue(): Promise<void> {
    await del(PENDING_REPLACEMENTS_KEY);
  },

  /**
   * Sincroniza todos os itens pendentes com o Supabase.
   * Usa upsert com id como chave de idempotência.
   * Dispara 'replacement:sync-completed' ao final.
   */
  async syncPendingReplacements(): Promise<{ synced: number; failed: number }> {
    const queue = await this.listPending();
    if (queue.length === 0) return { synced: 0, failed: 0 };

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return { synced: 0, failed: queue.length };

    let synced = 0;
    let failed = 0;

    for (const item of queue) {
      if (!shouldRetry(item)) continue;

      try {
        const { error } = await supabase
          .from('replacement_data')
          .upsert(
            {
              id: item.id, // UUID como PK — idempotência
              farm_id: item.farm_id,
              retiro_id: item.retiro_id,
              year: item.year,
              month: item.month,
              num_animals: item.num_animals,
              avg_price_arroba: item.avg_price_arroba ?? null,
              avg_weight_kg: item.avg_weight_kg ?? null,
              price_per_kg: item.price_per_kg ?? null,
              freight_cost: item.freight_cost ?? null,
              commission_cost: item.commission_cost ?? null,
            },
            { onConflict: 'id' },
          );

        if (error) {
          // Unique violation (código 23505) — já foi sincronizado
          if (error.code === '23505') {
            await this.removeFromQueue(item.id);
            synced++;
            continue;
          }
          throw error;
        }

        await this.removeFromQueue(item.id);
        synced++;
      } catch (err: any) {
        item.retryCount = (item.retryCount || 0) + 1;
        item.lastAttempt = new Date().toISOString();
        item.syncError = err.message || String(err);
        failed++;
      }
    }

    // Persiste os contadores de retry atualizados
    await update(PENDING_REPLACEMENTS_KEY, () => queue);

    window.dispatchEvent(
      new CustomEvent('replacement:sync-completed', {
        detail: { synced, failed },
      }),
    );

    return { synced, failed };
  },

  /** Retorna a quantidade de itens pendentes na fila */
  async getPendingCount(): Promise<number> {
    const queue = await this.listPending();
    return queue.length;
  },
};
