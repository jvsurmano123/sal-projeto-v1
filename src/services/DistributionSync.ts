import { supabase } from '@/lib/supabase';
import { SyncEngine } from '@/lib/SyncEngine';
import type { FalhaDeSync } from '@/lib/SyncEngine';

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
  /**
   * Quem fez a entrega, gravado NO MOMENTO do registro (não a sessão do momento
   * do envio — o aparelho pode trocar de usuário antes de ter sinal).
   */
  delivered_by?: string | null;
  /** Fazenda do registro. Só para log/diagnóstico; não vai para `distributions`. */
  farm_id?: string | null;
  retryCount?: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt?: string;
  adiadoPor?: 'sem-sessao' | 'sem-rede';
}

const DEVICE_ID_KEY = 'sal_device_id';

function obterDeviceId(): string | null {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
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
      rotulo: 'abastecimento',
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
      // Itens antigos (enfileirados antes desta versão) não têm delivered_by:
      // aí o melhor que dá para fazer é usar a sessão atual.
      delivered_by: item.delivered_by || session.user.id,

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

  /** Best-effort: registra a falha em `sync_logs` sem bloquear a fila. */
  protected async onPermanentFailure(falha: FalhaDeSync<PendingDistribution>): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || !falha.item.farm_id) return;
    await supabase.from('sync_logs').insert({
      farm_id: falha.item.farm_id,
      user_id: session.user.id,
      device_id: obterDeviceId(),
      operation_type: 'create',
      table_name: 'distributions',
      records_synced: 0,
      success: false,
      error_message: `${falha.codigo ? `[${falha.codigo}] ` : ''}${falha.erroOriginal}`.slice(0, 1000),
      duration_ms: null,
    });
  }
}

// Singleton export for convenient use across the app
export const distributionSync = DistributionSync.getInstance();
