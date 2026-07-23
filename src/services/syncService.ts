import { get, update, set } from 'idb-keyval';
import { supabase } from '../lib/supabase';
import type { SyncQueueItem } from '../types';

const SYNC_QUEUE_KEY = 'transfer_sync_queue';
const BASE_RETRY_DELAY_MS = 30000; // 30 segundos (alinhado com offlineSync)
const MAX_QUEUE_SIZE = 100;
let isSyncing = false;

export interface ProcessarFilaOutput {
  processados: number;
  sucesso: number;
  falha: number;
  erros: { item_id: string; error: string }[];
}

export const SyncService = {
  async adicionarFila(item: SyncQueueItem): Promise<void> {
    const fila = await this.listarPendentes();
    if (fila.length >= MAX_QUEUE_SIZE) {
      throw new Error(
        `Fila de sincronização cheia (${MAX_QUEUE_SIZE} itens). Sincronize antes de adicionar mais.`
      );
    }
    const novaFila = [...fila, item];
    await set(SYNC_QUEUE_KEY, novaFila);
    window.dispatchEvent(new CustomEvent('transfer-sync-queued'));
  },

  async listarPendentes(): Promise<SyncQueueItem[]> {
    try {
      const fila = await get<SyncQueueItem[]>(SYNC_QUEUE_KEY);
      return Array.isArray(fila) ? fila : [];
    } catch {
      return [];
    }
  },

  async getPendingCount(): Promise<number> {
    const fila = await this.listarPendentes();
    return fila.length;
  },

  async processarFila(): Promise<ProcessarFilaOutput> {
    if (isSyncing) {
      return { processados: 0, sucesso: 0, falha: 0, erros: [] };
    }

    const fila = await this.listarPendentes();
    if (fila.length === 0) {
      window.dispatchEvent(
        new CustomEvent('transfer-sync-status-change', {
          detail: { status: 'idle' },
        })
      );
      return { processados: 0, sucesso: 0, falha: 0, erros: [] };
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return {
        processados: 0,
        sucesso: 0,
        falha: fila.length,
        erros: [{ item_id: 'auth', error: 'Sem sessão ativa' }],
      };
    }

    try {
      isSyncing = true;
      window.dispatchEvent(
        new CustomEvent('transfer-sync-status-change', {
          detail: { status: 'syncing' },
        })
      );

      const resultados: ProcessarFilaOutput = {
        processados: 0,
        sucesso: 0,
        falha: 0,
        erros: [],
      };

      const itensProntos = fila.filter((item) => this._deveRetry(item));
      let filaModificada = false;

      for (const item of itensProntos) {
        try {
          await this._sincronizarItem(item, session.user.id);
          await this.removerDaFila(item.id);
          resultados.sucesso++;
          filaModificada = true;
        } catch (error: any) {
          item.tentativas++;
          item.proximo_retry_em = this._calcularProximoRetry(item.tentativas);
          item.updated_at = new Date().toISOString();
          resultados.erros.push({
            item_id: item.id,
            error: error.message || String(error),
          });
          resultados.falha++;
          filaModificada = true;
        }
        resultados.processados++;
      }

      if (filaModificada) {
        await this._persistirFila(fila);
      }

      window.dispatchEvent(
        new CustomEvent('transfer-sync-completed', {
          detail: { synced: resultados.sucesso, failed: resultados.falha },
        })
      );

      const remaining = await this.getPendingCount();
      window.dispatchEvent(
        new CustomEvent('transfer-sync-status-change', {
          detail: { status: remaining > 0 ? 'backoff' : 'idle' },
        })
      );

      return resultados;
    } finally {
      isSyncing = false;
    }
  },

  async _persistirFila(fila: SyncQueueItem[]): Promise<void> {
    await set(SYNC_QUEUE_KEY, fila);
  },

  async removerDaFila(id: string): Promise<void> {
    await update(SYNC_QUEUE_KEY, (val: any) => {
      const fila = Array.isArray(val) ? val : [];
      return fila.filter((item: SyncQueueItem) => item.id !== id);
    });
    window.dispatchEvent(
      new CustomEvent('transfer-sync-completed', { detail: { id } })
    );
  },

  _deveRetry(item: SyncQueueItem): boolean {
    if (item.tentativas >= item.max_tentativas) return false;
    if (item.proximo_retry_em) {
      const retryTime = new Date(item.proximo_retry_em).getTime();
      if (Date.now() < retryTime) return false;
    }
    return true;
  },

  async _sincronizarItem(
    item: SyncQueueItem,
    userId: string
  ): Promise<void> {
    const t = item.payload;
    const { data, error } = await supabase.rpc('executar_transferencia', {
      p_transferencia_id: t.id,
      p_pasture_origem_id: t.pasture_origem_id,
      p_tipo: t.tipo,
      p_quantidade_total: t.quantidade_total,
      p_destinos: t.destinos as unknown as any[],
      p_usuario_id: userId,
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
  },

  _calcularProximoRetry(tentativas: number): string {
    const baseDelay = Math.min(
      Math.pow(2, tentativas - 1) * BASE_RETRY_DELAY_MS,
      60000
    );
    const jitter = baseDelay * 0.25 * (Math.random() * 2 - 1);
    const delay = baseDelay + jitter;
    return new Date(Date.now() + delay).toISOString();
  },
};
