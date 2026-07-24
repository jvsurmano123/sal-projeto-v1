import { supabase } from '@/lib/supabase';
import { SyncEngine } from '@/lib/SyncEngine';

export interface PendingConfinement {
  id: string;
  farm_id: string;
  retiro_id: string;
  year: number;
  month: number;
  num_animals: number;
  avg_entry_weight_kg?: number | null;
  avg_entry_weight_arroba?: number | null;
  entry_price_arroba?: number | null;
  acquisition_cost?: number | null;
  avg_consumption_days?: number | null;
  exit_weight_kg?: number | null;
  exit_weight_arroba?: number | null;
  carcass_weight_kg?: number | null;
  carcass_weight?: number | null;
  carcass_yield_percentage?: number | null;
  gmd?: number | null;
  gdc?: number | null;
  ms_consumption_percentage?: number | null;
  feed_conversion?: number | null;
  feed_efficiency?: number | null;
  nutrition_cost?: number | null;
  operational_cost?: number | null;
  daily_cost?: number | null;
  total_avg_cost?: number | null;
  avg_sale_price_arroba?: number | null;
  avg_sale_price_head?: number | null;
  cost_arroba_produced?: number | null;
  profit?: number | null;
  retryCount?: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt?: string;
}

/**
 * Sync engine for confinement records.
 * Inserts into the `confinement_data` table with local UUID for idempotency.
 */
export class ConfinementSync extends SyncEngine<PendingConfinement> {
  private static _instance: ConfinementSync;

  static getInstance(): ConfinementSync {
    if (!this._instance) {
      this._instance = new ConfinementSync();
    }
    return this._instance;
  }

  private constructor() {
    super({
      storageKey: 'pending_confinements_queue',
      maxRetries: 5,
      baseRetryMs: 30000,
      maxRetryMs: 3_600_000, // 1h
      maxQueueSize: 200,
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
   * Validates pending confinement fields before queueing.
   */
  validate(data: Omit<PendingConfinement, 'id'>): string | null {
    if (!data.farm_id) return 'Fazenda não identificada';
    if (!data.retiro_id) return 'Retiro é obrigatório';
    if (!data.year || data.year < 1900 || data.year > 2100) return 'Ano inválido';
    if (!data.month || data.month < 1 || data.month > 12) return 'Mês inválido';
    if (!data.num_animals || data.num_animals <= 0) return 'Número de animais deve ser positivo';
    if (data.num_animals > 100000) return 'Número de animais excede o limite máximo (100.000)';
    return null;
  }

  /**
   * Queues a confinement item (with validation).
   * @returns the item ID
   */
  async addPendingConfinement(
    data: Omit<PendingConfinement, 'id' | 'retryCount' | 'lastAttempt' | 'syncError' | 'createdAt'>,
  ): Promise<string> {
    const validationError = this.validate(data);
    if (validationError) throw new Error(validationError);

    const id = crypto.randomUUID();
    const item: PendingConfinement = {
      ...data,
      id,
      retryCount: 0,
      createdAt: new Date().toISOString(),
    };

    // Anti-duplication: mesmo retiro + mês/ano + quantidade em 10s
    return this.addItem(item, ['retiro_id', 'month', 'year', 'num_animals']);
  }

  /**
   * Lists all pending confinement items in the queue.
   */
  async listPending(): Promise<PendingConfinement[]> {
    return this.getQueue();
  }

  /**
   * Removes a specific item from the queue by ID.
   */
  async removeFromQueue(id: string): Promise<void> {
    return this.removeItem(id);
  }

  /**
   * Processes the full queue — syncs all pending confinements.
   */
  async syncPendingConfinements(): Promise<{ synced: number; failed: number; total: number }> {
    return this.processQueue();
  }

  /**
   * Gets the count of pending confinements in the queue.
   */
  async getPendingCount(): Promise<number> {
    return super.getPendingCount();
  }

  /**
   * Syncs a single confinement item: insert into `confinement_data` table.
   * Uses the local UUID as PK — if already exists (23505), treat as success.
   */
  protected async syncItem(item: PendingConfinement): Promise<boolean> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Sem sessão ativa');

    const { error } = await supabase.from('confinement_data').insert({
      id: item.id,
      farm_id: item.farm_id,
      retiro_id: item.retiro_id,
      year: item.year,
      month: item.month,
      num_animals: item.num_animals,
      avg_entry_weight_kg: item.avg_entry_weight_kg ?? null,
      avg_entry_weight_arroba: item.avg_entry_weight_arroba ?? null,
      entry_price_arroba: item.entry_price_arroba ?? null,
      acquisition_cost: item.acquisition_cost ?? null,
      avg_consumption_days: item.avg_consumption_days ?? null,
      exit_weight_kg: item.exit_weight_kg ?? null,
      exit_weight_arroba: item.exit_weight_arroba ?? null,
      carcass_weight_kg: item.carcass_weight_kg ?? null,
      carcass_weight: item.carcass_weight ?? null,
      carcass_yield_percentage: item.carcass_yield_percentage ?? null,
      gmd: item.gmd ?? null,
      gdc: item.gdc ?? null,
      ms_consumption_percentage: item.ms_consumption_percentage ?? null,
      feed_conversion: item.feed_conversion ?? null,
      feed_efficiency: item.feed_efficiency ?? null,
      nutrition_cost: item.nutrition_cost ?? null,
      operational_cost: item.operational_cost ?? null,
      daily_cost: item.daily_cost ?? null,
      total_avg_cost: item.total_avg_cost ?? null,
      avg_sale_price_arroba: item.avg_sale_price_arroba ?? null,
      avg_sale_price_head: item.avg_sale_price_head ?? null,
      cost_arroba_produced: item.cost_arroba_produced ?? null,
      profit: item.profit ?? null,
    });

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
export const confinementSync = ConfinementSync.getInstance();
