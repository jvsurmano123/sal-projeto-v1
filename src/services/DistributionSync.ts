import { supabase } from '@/lib/supabase';
import { SyncEngine } from '@/lib/SyncEngine';

export interface PendingDistribution {
  id: string;
  lot_id: string;
  reservoir_id?: string | null;
  amount_delivered_kg: number;
  delivery_date: string;
  cocho_quality: string;
  has_reservoir?: boolean;
  reservoir_bags_before?: number | null;
  reservoir_bags_added?: number | null;
  cocho_bags_added: number;
  notes?: string | null;
  had_salt?: boolean;
  has_cocho?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  retryCount?: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt?: string;
}

/**
 * Sync engine for distribution (field) records.
 * Inserts directly into the `distributions` table.
 * Uses local UUID as PK for idempotency.
 */
export class DistributionSync extends SyncEngine<PendingDistribution> {
  private static _instance: DistributionSync;

  static getInstance(): DistributionSync {
    if (!this._instance) {
      this._instance = new DistributionSync();
    }
    return this._instance;
  }

  private constructor() {
    super({
      storageKey: 'pending_distributions_queue',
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
   * Validates pending distribution fields before queueing.
   */
  validate(data: Omit<PendingDistribution, 'id'>): string | null {
    if (!data.lot_id) return 'lot_id é obrigatório';
    if (!data.amount_delivered_kg || data.amount_delivered_kg <= 0) return 'Quantidade deve ser positiva';
    if (data.amount_delivered_kg > 50000) return 'Quantidade excede limite máximo (50.000 kg)';
    if (!data.delivery_date) return 'Data de entrega é obrigatória';
    if (!data.cocho_quality) return 'Qualidade do cocho é obrigatória';
    if (
      data.has_reservoir &&
      (data.reservoir_bags_before === undefined ||
        data.reservoir_bags_before === null ||
        data.reservoir_bags_added === undefined ||
        data.reservoir_bags_added === null)
    ) {
      return 'Quantidades do reservatório são obrigatórias quando há reservatório';
    }
    if (
      data.cocho_bags_added === undefined ||
      data.cocho_bags_added === null ||
      data.cocho_bags_added < 0
    ) {
      return 'Quantidade no cocho é obrigatória e não pode ser negativa';
    }
    return null;
  }

  /**
   * Queues a distribution item (with validation).
   * @returns the item ID
   */
  async addDistribution(data: Omit<PendingDistribution, 'id' | 'retryCount' | 'lastAttempt' | 'syncError' | 'createdAt'>): Promise<string> {
    const validationError = this.validate(data);
    if (validationError) throw new Error(validationError);

    const id = crypto.randomUUID();
    const item: PendingDistribution = {
      ...data,
      id,
      retryCount: 0,
      createdAt: new Date().toISOString(),
    };

    return this.addItem(item, ['lot_id', 'amount_delivered_kg']);
  }

  /**
   * Syncs a single distribution item: insert into `distributions` table.
   * Uses the local UUID as PK — if already exists (23505), treat as success.
   */
  protected async syncItem(item: PendingDistribution): Promise<boolean> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Sem sessão ativa');

    const { error } = await supabase.from('distributions').insert({
      id: item.id,
      lot_id: item.lot_id,
      reservoir_id: item.reservoir_id || null,
      amount_delivered_kg: item.amount_delivered_kg,
      delivery_date: item.delivery_date,
      delivered_by: session.user.id,

      cocho_quality: item.cocho_quality,
      has_reservoir: item.has_reservoir ?? false,
      reservoir_bags_before: item.reservoir_bags_before,
      reservoir_bags_added: item.reservoir_bags_added,
      cocho_bags_added: item.cocho_bags_added,

      notes: item.notes ?? null,

      had_salt: item.had_salt ?? false,
      has_cocho: item.has_cocho ?? true,

      latitude: item.latitude,
      longitude: item.longitude,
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
export const distributionSync = DistributionSync.getInstance();
