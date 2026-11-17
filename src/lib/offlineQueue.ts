/**
 * Fila Offline Genérica de Escrita (CRUD)
 *
 * Usa localStorage para persistência simples via JSON.stringify/parse.
 * Permite enfileirar operações de upsert/delete para qualquer entidade
 * enquanto o dispositivo estiver offline e processá-las quando a
 * conectividade for restaurada.
 *
 * Operações das entidades 'user' e 'setting' não são mais enfileiradas:
 * ações de equipe e configurações exigem internet.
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
  /** Nome da entidade (ex: 'confinement', 'supplement', 'lot', 'birth', 'replacement') */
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
 * Entidades que já foram enfileiradas por versões antigas do app, mas que nunca
 * tiveram processador (ações de equipe e configurações agora exigem internet).
 * São descartadas na leitura para não ficarem "pendentes" para sempre.
 */
const ENTIDADES_SEM_PROCESSADOR = new Set(['user', 'setting']);

/**
 * Lê a fila completa do localStorage.
 */
function readQueue(): QueuedOperation[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as QueuedOperation[]).filter(
      (op) => !ENTIDADES_SEM_PROCESSADOR.has(op.entity),
    );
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

/**
 * Lê, transforma e grava a fila numa única etapa síncrona.
 *
 * Como o localStorage é síncrono e o JS roda numa thread só, nada se intercala
 * entre a leitura e a escrita. Toda alteração da fila passa por aqui: nunca se
 * regrava um "retrato" lido antes de um `await`, o que apagava operações
 * adicionadas (ou removidas) por outro fluxo nesse meio-tempo.
 */
function mutateQueue(fn: (queue: QueuedOperation[]) => QueuedOperation[]): void {
  writeQueue(fn(readQueue()));
}

/**
 * Trava de processamento: as chamadas de `processQueue` rodam uma de cada vez,
 * na ordem em que chegaram. Evita que dois processadores (ex.: lotes e
 * suplementos disparados juntos no evento `online`) enviem a mesma operação
 * duas vezes ou disputem a fila.
 */
let processingChain: Promise<unknown> = Promise.resolve();

/**
 * Tempo máximo de uma operação (`syncFn`). Sem isso, uma requisição pendurada
 * (rede ruim que não cai nem responde) travava a `processingChain` e, com ela,
 * a fila inteira de todas as entidades. Estourado o prazo, a operação conta
 * como falha e fica na fila para a próxima rodada (os envios são idempotentes
 * por id/chave, então uma resposta atrasada não duplica nada).
 */
export const TEMPO_MAXIMO_OPERACAO_MS = 30_000;

class TempoEsgotadoError extends Error {
  constructor(ms: number) {
    super(`Operação sem resposta em ${Math.round(ms / 1000)}s`);
    this.name = 'TempoEsgotadoError';
  }
}

function comPrazo<T>(promessa: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const prazo = new Promise<never>((_, rejeitar) => {
    timer = setTimeout(() => rejeitar(new TempoEsgotadoError(ms)), ms);
  });
  return Promise.race([promessa, prazo]).finally(() => clearTimeout(timer));
}

function withProcessingLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = processingChain.then(fn, fn);
  processingChain = run.catch(() => undefined);
  return run;
}

// ─── API Pública ────────────────────────────────────────────────────────────

/**
 * Roda `fn` com a fila travada: nenhum `processQueue` está no meio de um envio
 * enquanto ela roda (espera o que estiver em andamento terminar). Use para
 * cancelar uma operação pendente sem o risco de ela estar sendo enviada.
 */
export function comFilaTravada<T>(fn: () => Promise<T>): Promise<T> {
  return withProcessingLock(fn);
}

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
  const operation: QueuedOperation = {
    id: crypto.randomUUID(),
    entity,
    action,
    payload,
    createdAt: new Date().toISOString(),
    retryCount: 0,
  };

  // Anti-duplicação: se já existir operação da mesma entidade com o mesmo ID no payload,
  // substitui em vez de adicionar em dobro
  const payloadId = payload.id as string | undefined;
  let replaced = false;
  mutateQueue((queue) => {
    if (payloadId) {
      const existingIndex = queue.findIndex(
        (op) => op.entity === entity && (op.payload.id as string) === payloadId,
      );
      if (existingIndex >= 0) {
        replaced = true;
        const next = [...queue];
        next[existingIndex] = operation;
        return next;
      }
    }
    return [...queue, operation];
  });

  // Dispara evento para que a UI possa reagir
  if (!replaced && typeof window !== 'undefined') {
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
  mutateQueue((queue) => queue.filter((op) => op.id !== id));
}

/**
 * Processa a fila de operações pendentes (opcionalmente filtrada por entidade).
 *
 * Para cada operação, chama a função `syncFn` fornecida.
 * Se `syncFn` retornar `true`, a operação é removida da fila.
 * Se lançar exceção ou retornar `false`, incrementa `retryCount` e mantém na fila.
 *
 * As chamadas são serializadas (uma de cada vez) e cada resultado é aplicado
 * na fila atual pelo id da operação, então operações adicionadas durante o
 * processamento nunca se perdem.
 *
 * @param syncFn       - Função assíncrona que executa a operação no servidor.
 *                       Deve retornar `true` em caso de sucesso.
 * @param entityFilter - (opcional) Processa apenas operações desta entidade.
 *                       As demais permanecem intactas na fila, sem incremento de retry.
 * @returns Resumo com quantos foram sincronizados, falharam e total processado.
 */
export function processQueue(
  syncFn: (op: QueuedOperation) => Promise<boolean>,
  entityFilter?: string,
): Promise<QueueResult> {
  return withProcessingLock(async () => {
    // Retrato só para saber O QUE processar; a fila em si é alterada item a item.
    const target = readQueue().filter(
      (op) => !entityFilter || op.entity === entityFilter,
    );
    if (target.length === 0) return { synced: 0, failed: 0, total: 0 };

    let synced = 0;
    let failed = 0;

    for (const op of target) {
      let success = false;
      try {
        success = await comPrazo(Promise.resolve().then(() => syncFn(op)), TEMPO_MAXIMO_OPERACAO_MS);
      } catch (err) {
        console.warn(`[offlineQueue] Falha ao sincronizar ${op.entity}/${op.action} (${op.id}):`, err);
      }

      if (success) {
        synced++;
        // Remove só esta operação, pelo id, da fila ATUAL.
        mutateQueue((queue) => queue.filter((item) => item.id !== op.id));
      } else {
        failed++;
        mutateQueue((queue) =>
          queue.map((item) =>
            item.id === op.id ? { ...item, retryCount: (item.retryCount || 0) + 1 } : item,
          ),
        );
      }
    }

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
  });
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
