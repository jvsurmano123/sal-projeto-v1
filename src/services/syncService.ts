/**
 * Proxy module — delegates to the unified TransferSync engine.
 * Kept for backward compatibility. All new code should import from
 * '@/services/TransferSync' directly.
 */
import { transferSync } from '@/services/TransferSync';
import type { SyncQueueItem } from '@/types';

export type { SyncQueueItem };

export const SYNC_QUEUE_KEY = 'transfer_sync_queue';
export const BASE_RETRY_DELAY_MS = 30000;
export const MAX_QUEUE_SIZE = 100;

export interface ProcessarFilaOutput {
  processados: number;
  sucesso: number;
  falha: number;
  erros: { item_id: string; error: string }[];
}

/**
 * Retry delay with multiplicative symmetric jitter (same algo as SyncEngine).
 * @deprecated Use TransferSync directly.
 */
function getRetryDelay(tentativas: number): number {
  const exp = Math.min(tentativas, 5);
  const baseDelay = BASE_RETRY_DELAY_MS * Math.pow(2, exp);
  const halfJitter = baseDelay * 0.25;
  const jitter = halfJitter * (Math.random() * 2 - 1);
  return Math.min(baseDelay + jitter, 3_600_000); // 1h cap
}

/**
 * @deprecated Use TransferSync directly.
 */
function deveRetry(item: SyncQueueItem): boolean {
  if (item.tentativas >= item.max_tentativas) return false;
  if (item.proximo_retry_em) {
    const retryTime = new Date(item.proximo_retry_em).getTime();
    if (Date.now() < retryTime) return false;
  }
  return true;
}

export const SyncService = {
  async adicionarFila(item: SyncQueueItem): Promise<void> {
    await transferSync.addTransfer(item);
  },

  async listarPendentes(): Promise<SyncQueueItem[]> {
    return transferSync.listarPendentes();
  },

  async getPendingCount(): Promise<number> {
    return transferSync.getPendingCount();
  },

  async processarFila(): Promise<ProcessarFilaOutput> {
    const fila = await this.listarPendentes();
    if (fila.length === 0) {
      return { processados: 0, sucesso: 0, falha: 0, erros: [] };
    }

    // Snapshot of IDs before processing so we can identify which items failed
    const idToErrorBefore = new Map<string, string>();
    for (const item of fila) {
      if ((item as any).syncError) idToErrorBefore.set(item.id, (item as any).syncError);
    }

    const result = await transferSync.processQueue();

    // Items that were successfully synced are removed from the queue.
    // Items that failed permanently also get removed.
    // Remaining items = retryable failures. Read their syncError.
    const remaining = await this.listarPendentes();
    const erros: { item_id: string; error: string }[] = [];

    // Items that failed permanently were removed — use the pre-sync snapshot
    const newFailedIds = new Set(remaining.map((r) => r.id));
    for (const [filaId, filaError] of idToErrorBefore) {
      if (newFailedIds.has(filaId)) {
        erros.push({ item_id: filaId, error: filaError });
      }
    }

    // Items remaining now still have errors — collect them
    for (const item of remaining) {
      if (item.syncError) {
        erros.push({ item_id: item.id, error: item.syncError });
      }
    }

    return {
      processados: result.synced + result.failed,
      sucesso: result.synced,
      falha: result.failed,
      erros,
    };
  },

  async removerDaFila(id: string): Promise<void> {
    return transferSync.removerDaFila(id);
  },

  _deveRetry(item: SyncQueueItem): boolean {
    return deveRetry(item);
  },

  _calcularProximoRetry(tentativas: number): string {
    const delay = getRetryDelay(tentativas);
    return new Date(Date.now() + delay).toISOString();
  },

  async _persistirFila(fila: SyncQueueItem[]): Promise<void> {
    // Delegate to TransferSync: clear + re-add all items
    await transferSync.clearQueue();
    for (const item of fila) {
      await transferSync.addTransfer(item);
    }
  },
};
