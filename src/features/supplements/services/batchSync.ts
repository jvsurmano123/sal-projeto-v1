import { get, update, del } from 'idb-keyval';
import { supabase } from '@/lib/supabase';

/**
 * batchSync — Serviço offline-first para criação de batidas com RPC transacional.
 *
 * FLUXO:
 *   Online  → chama RPC `criar_batida` no Supabase (transação atômica no servidor)
 *   Offline  → enfileira no IndexedDB via idb-keyval
 *   Retry    → na próxima chamada online, tenta sincronizar fila pendente
 *
 * GARANTIAS:
 *   - Atomicidade: RPC executa INSERT batch + INSERT ingredients + UPDATE stock
 *     numa única transação SQL (tudo ou nada)
 *   - Idempotência: cada batida leva um idempotency_key (UUID v4) — se a RPC
 *     for chamada 2x com a mesma key, o segundo call é ignorado
 *   - Rollback automático: se qualquer passo falhar no servidor, o PostgreSQL
 *     reverte tudo (EXCEPTION block)
 */

const PENDING_BATCHES_KEY = 'pending_batches_queue';
const MAX_RETRIES = 5;
const BASE_RETRY_DELAY_MS = 10000;
const MAX_QUEUE_SIZE = 50;

// ============================================================
// Tipos
// ============================================================

export interface BatchIngredientData {
  ingredient_id: string;
  quantity_used: number;
  unit_cost_at_time: number;
}

export interface CreateBatchInput {
  farm_id: string;
  supplement_id: string;
  batch_name: string;
  batch_date: string;
  total_cost: number;
  bags_produced: number;
  bag_weight_kg: number;
  notes: string | null;
  created_by: string;
  ingredients: BatchIngredientData[];
}

export interface PendingBatch {
  id: string; // idempotency_key (UUID v4)
  data: CreateBatchInput;
  retryCount: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt: string;
}

export type BatchStatus = 'saved' | 'pending' | 'failed';

// ============================================================
// Helpers
// ============================================================

function getRetryDelay(retryCount: number): number {
  const delay = BASE_RETRY_DELAY_MS * Math.pow(2, Math.min(retryCount, 5));
  const jitter = delay * 0.2 * Math.random();
  return Math.min(delay + jitter, 3600000);
}

function shouldRetry(item: PendingBatch): boolean {
  if ((item.retryCount || 0) >= MAX_RETRIES) return false;
  if (item.lastAttempt) {
    const lastAttempt = new Date(item.lastAttempt).getTime();
    const delay = getRetryDelay(item.retryCount || 0);
    if (Date.now() - lastAttempt < delay) return false;
  }
  return true;
}

/** Valida campos obrigatórios antes de enviar para a RPC */
function validateBatchInput(input: CreateBatchInput): string | null {
  if (!input.farm_id) return 'Fazenda não identificada';
  if (!input.supplement_id) return 'Suplemento é obrigatório';
  if (!input.created_by) return 'Usuário não identificado';
  if (!input.ingredients || input.ingredients.length === 0)
    return 'Ao menos 1 ingrediente é obrigatório';
  if (input.ingredients.some((i) => i.quantity_used <= 0))
    return 'Todos os ingredientes precisam de quantidade > 0';
  if (input.ingredients.some((i) => !i.ingredient_id))
    return 'Ingrediente sem ID';
  return null;
}

// ============================================================
// Queue management
// ============================================================

async function listPending(): Promise<PendingBatch[]> {
  try {
    const queue = await get<PendingBatch[]>(PENDING_BATCHES_KEY);
    return Array.isArray(queue) ? queue : [];
  } catch {
    return [];
  }
}

async function removeFromQueue(id: string): Promise<void> {
  await update(PENDING_BATCHES_KEY, (val: unknown) => {
    const queue = Array.isArray(val) ? val : [];
    return queue.filter((item: PendingBatch) => item.id !== id);
  });
}

async function addToQueue(item: PendingBatch): Promise<void> {
  await update(PENDING_BATCHES_KEY, (val: unknown) => {
    const current = Array.isArray(val) ? val : [];
    if (current.some((existing: PendingBatch) => existing.id === item.id))
      return current;
    return [...current, item];
  });
}

// ============================================================
// API
// ============================================================

export const batchSync = {
  /**
   * Cria uma batida com atomicidade garantida.
   *
   * - Online: chama a RPC `criar_batida` (transação SQL no servidor)
   * - Offline (ou falha de rede): enfileira localmente com retry automático
   *
   * @returns Objeto com { batch_id?, status, message }
   */
  async createBatch(
    input: CreateBatchInput,
  ): Promise<{ batch_id?: string; status: BatchStatus; message: string }> {
    // Validação local
    const validationError = validateBatchInput(input);
    if (validationError) {
      return { status: 'failed', message: validationError };
    }

    // Gera idempotency_key UUID v4 para esta operação
    const idempotencyKey = crypto.randomUUID();

    // Monta payload para a RPC
    const payload = {
      ...input,
      idempotency_key: idempotencyKey,
      ingredients: input.ingredients.map((ing) => ({
        ingredient_id: ing.ingredient_id,
        quantity_used: ing.quantity_used,
        unit_cost_at_time: ing.unit_cost_at_time,
      })),
    };

    try {
      // Tenta via RPC transacional
      const { data, error } = await supabase.rpc('criar_batida', {
        p_dados: payload,
      });

      if (error) throw error;

      if (!data?.success) {
        throw new Error(data?.message || 'RPC retornou falha');
      }

      // Dispara evento de sucesso
      window.dispatchEvent(
        new CustomEvent('batch:created', {
          detail: { batch_id: data.batch_id, idempotency_key: idempotencyKey },
        }),
      );

      return {
        batch_id: data.batch_id,
        status: 'saved',
        message: 'Batida salva com sucesso',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      // Se for erro de rede / offline, enfileira
      const errObj = err as Record<string, unknown>;
      const isNetworkError =
        msg.includes('Failed to fetch') ||
        msg.includes('NetworkError') ||
        msg.includes('network') ||
        (err instanceof Object && 'code' in err && errObj.code === 'NETWORK_ERROR') ||
        !navigator.onLine;

      // Erro de estoque insuficiente é definitivo — não enfileira
      if (msg.includes('ESTOQUE_INSUFICIENTE')) {
        return {
          status: 'failed',
          message: msg || 'Estoque insuficiente para um ou mais ingredientes',
        };
      }

      // Erro de ingrediente não encontrado — também definitivo
      if (msg.includes('INGREDIENTE_NAO_ENCONTRADO')) {
        return {
          status: 'failed',
          message: msg || 'Ingrediente não encontrado no banco',
        };
      }

      if (isNetworkError) {
        // Enfileira para sincronização posterior
        const queue = await listPending();

        if (queue.length >= MAX_QUEUE_SIZE) {
          return {
            status: 'failed',
            message: `Fila de sincronização cheia (${MAX_QUEUE_SIZE} itens). Sincronize antes de tentar novamente.`,
          };
        }

        const pendingItem: PendingBatch = {
          id: idempotencyKey,
          data: input,
          retryCount: 0,
          createdAt: new Date().toISOString(),
        };

        try {
          await addToQueue(pendingItem);
          window.dispatchEvent(
            new CustomEvent('batch:queued', {
              detail: { id: idempotencyKey },
            }),
          );

          return {
            status: 'pending',
            message:
              'Sem conexão — batida enfileirada para sincronização automática',
          };
        } catch {
          return {
            status: 'failed',
            message: 'Erro ao salvar na fila offline: armazenamento local cheio',
          };
        }
      }

      // Outros erros são considerados falha permanente
      return {
        status: 'failed',
        message: msg || 'Erro desconhecido ao criar batida',
      };
    }
  },

  /**
   * Sincroniza todas as batidas pendentes com o Supabase via RPC.
   * Usa idempotency_key para garantir que operações já processadas
   * não debitem estoque 2x.
   */
  async syncPendingBatches(): Promise<{ synced: number; failed: number }> {
    const queue = await listPending();
    if (queue.length === 0) return { synced: 0, failed: 0 };

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return { synced: 0, failed: queue.length };

    let synced = 0;
    let failed = 0;

    for (const item of queue) {
      if (!shouldRetry(item)) {
        // Excedeu retries — remove da fila como falha permanente
        await removeFromQueue(item.id);
        failed++;
        continue;
      }

      try {
        // Monta payload com a mesma idempotency_key da criação original
        const payload = {
          ...item.data,
          idempotency_key: item.id,
          ingredients: item.data.ingredients.map((ing) => ({
            ingredient_id: ing.ingredient_id,
            quantity_used: ing.quantity_used,
            unit_cost_at_time: ing.unit_cost_at_time,
          })),
        };

        const { data, error } = await supabase.rpc('criar_batida', {
          p_dados: payload,
        });

        if (error) throw error;

        if (data?.success) {
          await removeFromQueue(item.id);
          synced++;
          window.dispatchEvent(
            new CustomEvent('batch:created', {
              detail: { batch_id: data.batch_id, idempotency_key: item.id },
            }),
          );
        } else {
          // Erro de negócio (estoque, ingrediente inválido) — falha permanente
          if (
            data?.code === 'ESTOQUE_INSUFICIENTE' ||
            data?.code === 'INGREDIENTE_NAO_ENCONTRADO'
          ) {
            await removeFromQueue(item.id);
            failed++;
          } else {
            throw new Error(data?.message || 'RPC retornou falha');
          }
        }
      } catch (err: unknown) {
        // Atualiza contagem de retry
        item.retryCount = (item.retryCount || 0) + 1;
        item.lastAttempt = new Date().toISOString();
        item.syncError = err instanceof Error ? err.message : String(err);
        failed++;
      }
    }

    // Persiste contadores de retry atualizados, removendo items syncados
    // Filter out items that were successfully synced or permanently failed
    const remainingItems = queue.filter((item) => {
      // Items that were synced already got removed from storage via removeFromQueue
      // We rebuild the queue from what's still in storage
      return item.retryCount !== undefined && item.retryCount < MAX_RETRIES;
    });
    // Re-read actual queue state and persist retry counters for remaining items
    const actualQueue = await listPending();
    // Update retry counters for items still in queue
    for (const item of actualQueue) {
      const matchingItem = queue.find((q) => q.id === item.id);
      if (matchingItem) {
        item.retryCount = matchingItem.retryCount || 0;
        item.lastAttempt = matchingItem.lastAttempt;
        item.syncError = matchingItem.syncError;
      }
    }
    await update(PENDING_BATCHES_KEY, () => actualQueue);

    window.dispatchEvent(
      new CustomEvent('batch:sync-completed', {
        detail: { synced, failed },
      }),
    );

    return { synced, failed };
  },

  /** Retorna o número de batidas aguardando sincronização */
  async getPendingCount(): Promise<number> {
    const queue = await listPending();
    return queue.length;
  },

  /** Retorna a lista completa de batidas pendentes */
  async listPending(): Promise<PendingBatch[]> {
    return listPending();
  },

  /** Remove uma batida específica da fila */
  async remove(id: string): Promise<void> {
    await removeFromQueue(id);
  },

  /** Limpa toda a fila de batidas pendentes */
  async clearQueue(): Promise<void> {
    await del(PENDING_BATCHES_KEY);
  },
};
