/**
 * Fila Offline Genérica de Escrita (CRUD)
 *
 * Usa localStorage para persistência simples via JSON.stringify/parse.
 * Permite enfileirar operações de upsert/delete para qualquer entidade
 * enquanto o dispositivo estiver offline e processá-las quando a
 * conectividade for restaurada.
 *
 * Exemplo de uso:
 *   import { addToQueue, processQueue } from '@/lib/offlineQueue';
 *
 *   // Offline: enfileira a operação
 *   await addToQueue('confinement', 'upsert', { id: '...', farm_id: '...' });
 *
 *   // Online: processa toda a fila
 *   const result = await processQueue(async (op) => {
 *     if (op.action === 'upsert') {
 *       await supabase.from(op.entity).upsert(op.payload);
 *     }
 *     return true;
 *   });
 */

// ─── Constantes ─────────────────────────────────────────────────────────────

/** Chave única no localStorage para a fila de operações */
const QUEUE_KEY = 'hermes_offline_queue';

// ─── Tipos ──────────────────────────────────────────────────────────────────

/** Ação suportada pela fila offline */
export type QueueAction = 'upsert' | 'delete';

/** Uma operação enfileirada para sincronização posterior */
export interface QueuedOperation {
  /** Identificador único da operação */
  id: string;
  /** Nome da entidade (ex: 'confinement', 'supplement', 'setting', 'user', 'replacement') */
  entity: string;
  /** Ação a executar */
  action: QueueAction;
  /** Payload da operação (dados para upsert, { id } para delete) */
  payload: Record<string, unknown>;
  /** Timestamp ISO de criação */
  createdAt: string;
  /** Quantidade de tentativas de sincronização já realizadas */
  retryCount: number;
}

/** Resultado do processamento da fila */
export interface QueueResult {
  synced: number;
  failed: number;
  total: number;
}

// ─── Queue Interna ──────────────────────────────────────────────────────────

/**
 * Lê a fila completa do localStorage.
 */
function readQueue(): QueuedOperation[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as QueuedOperation[];
  } catch {
    return [];
  }
}

/**
 * Persiste a fila completa no localStorage.
 */
function writeQueue(queue: QueuedOperation[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch (err) {
    console.error('[offlineQueue] Erro ao persistir fila:', err);
  }
}

// ─── API Pública ────────────────────────────────────────────────────────────

/**
 * Adiciona uma operação à fila offline.
 *
 * @param entity  - Nome da entidade (ex: 'confinement', 'supplement')
 * @param action  - 'upsert' para criar/atualizar, 'delete' para remover
 * @param payload - Dados da operação
 */
export async function addToQueue(
  entity: string,
  action: QueueAction,
  payload: Record<string, unknown>,
): Promise<void> {
  const queue = readQueue();

  const operation: QueuedOperation = {
    id: crypto.randomUUID(),
    entity,
    action,
    payload,
    createdAt: new Date().toISOString(),
    retryCount: 0,
  };

  // Anti-duplicação: se já existir operação idêntica (mesma entidade + mesmo ID no payload),
  // substitui em vez de adicionar em dobro
  const payloadId = payload.id as string | undefined;
  if (payloadId) {
    const existingIndex = queue.findIndex(
      (op) => op.entity === entity && (op.payload.id as string) === payloadId,
    );
    if (existingIndex >= 0) {
      queue[existingIndex] = operation;
      writeQueue(queue);
      return;
    }
  }

  queue.push(operation);
  writeQueue(queue);

  // Dispara evento para que a UI possa reagir
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('offline-queue:changed', { detail: { entity, action, id: operation.id } }));
  }
}

/**
 * Retorna todas as operações pendentes na fila.
 */
export async function getQueue(): Promise<QueuedOperation[]> {
  return readQueue();
}

/**
 * Remove uma operação da fila pelo ID.
 */
export async function removeFromQueue(id: string): Promise<void> {
  const queue = readQueue();
  const filtered = queue.filter((op) => op.id !== id);
  if (filtered.length !== queue.length) {
    writeQueue(filtered);
  }
}

/**
 * Processa a fila de operações pendentes (opcionalmente filtrada por entidade).
 *
 * Para cada operação, chama a função `syncFn` fornecida.
 * Se `syncFn` retornar `true`, a operação é removida da fila.
 * Se lançar exceção ou retornar `false`, incrementa `retryCount` e mantém na fila.
 *
 * @param syncFn       - Função assíncrona que executa a operação no servidor.
 *                       Deve retornar `true` em caso de sucesso.
 * @param entityFilter - (opcional) Processa apenas operações desta entidade.
 *                       As demais permanecem intactas na fila, sem incremento de retry.
 * @returns Resumo com quantos foram sincronizados, falharam e total processado.
 */
export async function processQueue(
  syncFn: (op: QueuedOperation) => Promise<boolean>,
  entityFilter?: string,
): Promise<QueueResult> {
  const queue = readQueue();
  const total = queue.length;
  if (total === 0) return { synced: 0, failed: 0, total: 0 };

  // Separa alvos (a processar) dos demais (mantidos intactos)
  const target = entityFilter
    ? queue.filter((op) => op.entity === entityFilter)
    : queue;
  const others = entityFilter
    ? queue.filter((op) => op.entity !== entityFilter)
    : [];

  if (target.length === 0) {
    return { synced: 0, failed: 0, total: 0 };
  }

  const failedIds: string[] = [];

  for (const op of target) {
    try {
      const success = await syncFn(op);
      if (!success) {
        op.retryCount++;
        failedIds.push(op.id);
      }
    } catch (err) {
      op.retryCount++;
      failedIds.push(op.id);
      console.warn(`[offlineQueue] Falha ao sincronizar ${op.entity}/${op.action} (${op.id}):`, err);
    }
  }

  // Mantém as operações que falharam + as que não eram alvo deste processamento
  const failedSet = new Set(failedIds);
  const remainingTarget = target.filter((op) => failedSet.has(op.id));
  const newQueue = [...others, ...remainingTarget];
  writeQueue(newQueue);

  const synced = target.length - failedIds.length;
  const failed = failedIds.length;

  if (failed > 0) {
    console.warn(`[offlineQueue] ${failed} operação(ões) falharam e permanecem na fila.`);
  }

  // Dispara evento de conclusão
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('offline-queue:completed', {
        detail: { synced, failed, total: target.length },
      }),
    );
  }

  return { synced, failed, total: target.length };
}

/**
 * Limpa todas as operações pendentes da fila.
 */
export async function clearQueue(): Promise<void> {
  writeQueue([]);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('offline-queue:cleared'));
  }
}

/**
 * Retorna a quantidade de operações pendentes na fila.
 */
export async function getQueueCount(): Promise<number> {
  return readQueue().length;
}

/**
 * Retorna a quantidade de operações pendentes para uma entidade específica.
 */
export async function getQueueCountByEntity(entity: string): Promise<number> {
  return readQueue().filter((op) => op.entity === entity).length;
}
