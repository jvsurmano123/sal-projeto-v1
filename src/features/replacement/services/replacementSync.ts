import { supabase } from '@/lib/supabase';
import { SyncEngine } from '@/lib/SyncEngine';
import type { ReplacementData } from '@/types';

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
  retryCount?: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt?: string;
}

/**
 * Sync engine for replacement records.
 * Upserts into the `replacement_data` table with local UUID for idempotency.
 */
export class ReplacementSyncEngine extends SyncEngine<PendingReplacement> {
  private static _instance: ReplacementSyncEngine;

  static getInstance(): ReplacementSyncEngine {
    if (!this._instance) {
      this._instance = new ReplacementSyncEngine();
    }
    return this._instance;
  }

  private constructor() {
    super({
      storageKey: 'pending_replacements_queue',
      maxRetries: 5,
      baseRetryMs: 30000,
      maxRetryMs: 3_600_000, // 1h
      maxQueueSize: 100,
      nonRetryableErrorPatterns: [
        /^4\d\d$/,
        /violates foreign key/,
        /violates not-null/,
        /violates check constraint/,
        /validation.*fail/i,
        /não permitido/i,
        /já registrado/i,
        /23505/, // unique violation — already synced
      ],
      initialSyncOnLoad: true,
    });
  }

  /**
   * Validates pending replacement fields before queueing.
   */
  validate(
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

  /**
   * Queues a replacement item (with validation).
   * @returns the item ID
   */
  async addPendingReplacement(
    data: Partial<ReplacementData> & { farm_id: string },
  ): Promise<string> {
    const validationError = this.validate({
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

    const id = data.id || crypto.randomUUID();
    const item: PendingReplacement = {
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

    // Anti-duplication: mesma fazenda + retiro + mês/ano em 10s
    return this.addItem(item, ['farm_id', 'retiro_id', 'year', 'month']);
  }

  /**
   * Lists all pending replacement items in the queue.
   */
  async listPending(): Promise<PendingReplacement[]> {
    return this.getQueue();
  }

  /**
   * Removes a specific item from the queue by ID.
   */
  async removeFromQueue(id: string): Promise<void> {
    return this.removeItem(id);
  }

  /**
   * Syncs a single replacement item: upsert into `replacement_data` table.
   * Uses the local UUID as PK — if already exists (23505), treat as success.
   */
  protected async syncItem(item: PendingReplacement): Promise<boolean> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Sem sessão ativa');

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
      if (error.code === '23505') {
        // Unique violation — already synced, treat as success
        return true;
      }
      throw error;
    }

    return true;
  }
}

// Singleton export for convenient use across the app
export const replacementSync = ReplacementSyncEngine.getInstance();
