import { supabase } from '@/lib/supabase';
import { SyncEngine } from '@/lib/SyncEngine';
import type { SyncQueueItem } from '@/types';

export interface ProcessarFilaOutput {
  processados: number;
  sucesso: number;
  falha: number;
  erros: { item_id: string; error: string }[];
}

/**
 * Sync engine for transfer records.
 * Calls the `executar_transferencia` RPC for each item.
 */
export class TransferSync extends SyncEngine<SyncQueueItem> {
  private static _instance: TransferSync;

  static getInstance(): TransferSync {
    if (!this._instance) {
      this._instance = new TransferSync();
    }
    return this._instance;
  }

  private constructor() {
    super({
      storageKey: 'transfer_sync_queue',
      maxRetries: 5,
      baseRetryMs: 30000,
      maxRetryMs: 3_600_000, // 1h (was broken at 60s in original code)
      maxQueueSize: 100,
      nonRetryableErrorPatterns: [
        /^4\d\d$/,
        /violates foreign key/,
        /violates not-null/,
        /validation.*fail/i,
        /não permitido/i,
        /já registrado/i,
        /invalid input/i,
      ],
      initialSyncOnLoad: true,
    });
  }

  /**
   * Adds a transfer item to the sync queue.
   */
  async addTransfer(item: SyncQueueItem): Promise<string> {
    return this.addItem(item);
  }

  /**
   * Syncs a single transfer item: calls executar_transferencia RPC.
   */
  protected async syncItem(item: SyncQueueItem): Promise<boolean> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Sem sessão ativa');

    const t = item.payload;
    const { data, error } = await supabase.rpc('executar_transferencia', {
      p_transferencia_id: t.id,
      p_pasture_origem_id: t.pasture_origem_id,
      p_tipo: t.tipo,
      p_quantidade_total: t.quantidade_total,
      p_destinos: t.destinos as unknown as any[],
      p_usuario_id: session.user.id,
      p_usuario_nome: t.usuario_nome,
      p_farm_id: t.farm_id,
      p_retiro_origem_nome: t.retiro_origem_nome,
      p_pasture_origem_nome: t.pasture_origem_nome,
      p_retiro_destino_id: t.retiro_destino_id,
      p_retiro_destino_nome: t.retiro_destino_nome,
    });

    if (error) throw error;
    if (!data?.success) {
      throw new Error(data?.message || 'Falha na sincronização');
    }

    return true;
  }

  // ─── Legacy API for backward compat ─────────────────────────────────────

  async listarPendentes(): Promise<SyncQueueItem[]> {
    return this.getQueue();
  }

  async removerDaFila(id: string): Promise<void> {
    return this.removeItem(id);
  }

  async processarFila(): Promise<ProcessarFilaOutput> {
    const result = await this.processQueue();
    return {
      processados: result.synced + result.failed,
      sucesso: result.synced,
      falha: result.failed,
      erros: [],
    };
  }
}

// Singleton export
export const transferSync = TransferSync.getInstance();
