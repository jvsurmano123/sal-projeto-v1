import { get, update, del } from 'idb-keyval';
import { supabase } from '@/lib/supabase';

/**
 * batchSync — Serviço offline-first para criação de batidas com RPC transacional.
 *
 * FLUXO:
 *   Online   → chama RPC `criar_batida` no Supabase (transação atômica no servidor)
 *   Offline  → enfileira no IndexedDB via idb-keyval
 *   Retry    → na próxima chamada online, tenta sincronizar fila pendente
 *   Conflito → batida recusada pelo servidor (ex.: estoque insuficiente) ou que
 *              esgotou as tentativas NÃO é descartada: vai para a lista de
 *              conflitos (`batch_conflicts_queue`), visível nas páginas de
 *              Fabricação e Estoque, onde pode ser reenviada ou descartada.
 *
 * GARANTIAS:
 *   - Atomicidade: RPC executa INSERT batch + INSERT ingredients + UPDATE stock
 *     numa única transação SQL (tudo ou nada)
 *   - Idempotência: cada batida leva um idempotency_key (UUID v4) — se a RPC
 *     for chamada 2x com a mesma key, o segundo call é ignorado
 *   - Rollback automático: se qualquer passo falhar no servidor, o PostgreSQL
 *     reverte tudo (EXCEPTION block)
 *   - Fila local: toda alteração é feita com `update` do idb-keyval, item a
 *     item; nada regrava um retrato antigo da fila.
 */

const PENDING_BATCHES_KEY = 'pending_batches_queue';
const MAX_RETRIES = 5;
const BASE_RETRY_DELAY_MS = 10000;
const MAX_QUEUE_SIZE = 50;

/** Batidas recusadas pelo servidor ou que esgotaram as tentativas. */
const CONFLICTS_KEY = 'batch_conflicts_queue';

/**
 * Códigos de `criar_batida` que pedem nova tentativa mais tarde.
 * Qualquer outro `success: false` (estoque insuficiente, ingrediente/suplemento
 * de outra fazenda, quantidade inválida, permissão) é definitivo → conflito.
 */
const CODIGOS_TEMPORARIOS = new Set(['NAO_AUTENTICADO']);

/**
 * SQLSTATEs que o `WHEN OTHERS` da `criar_batida` devolve no `code` e que são
 * passageiros: deadlock, falha de serialização, lock ocupado, timeout de
 * comando e queda de conexão/recursos do servidor.
 */
const SQLSTATES_TEMPORARIOS = new Set(['40001', '40P01', '55P03', '57014', '57P01', '57P02', '57P03']);
/** Classes inteiras de SQLSTATE temporárias: 08 (conexão) e 53 (recursos insuficientes). */
const CLASSES_SQLSTATE_TEMPORARIAS = ['08', '53'];

/** O `code` devolvido pela RPC indica falha passageira (tentar de novo depois)? */
export function ehCodigoTemporario(code: string | null | undefined): boolean {
  if (!code) return false;
  if (CODIGOS_TEMPORARIOS.has(code) || SQLSTATES_TEMPORARIOS.has(code)) return true;
  return /^[0-9A-Z]{5}$/.test(code) && CLASSES_SQLSTATE_TEMPORARIAS.some((c) => code.startsWith(c));
}

// ============================================================
// Tipos
// ============================================================

export interface BatchIngredientData {
  ingredient_id: string;
  /** Quantidade em kg (a mesma unidade do estoque). */
  quantity_used: number;
  unit_cost_at_time: number;
}

export interface CreateBatchInput {
  /** Fazenda do usuário logado (o servidor recusa outra). */
  farm_id: string;
  supplement_id: string;
  batch_name: string;
  batch_date: string;
  total_cost: number;
  bags_produced: number;
  bag_weight_kg: number;
  notes: string | null;
  /** Id do usuário logado (o servidor recusa outro). */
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

/** Batida que não pôde ser registrada no servidor e aguarda decisão do usuário. */
export interface BatidaEmConflito {
  id: string; // idempotency_key original
  data: CreateBatchInput;
  /** Motivo em pt-BR (mensagem do servidor ou da última falha). */
  motivo: string;
  /** Código do contrato, quando o servidor informou (ex.: ESTOQUE_INSUFICIENTE). */
  codigo?: string;
  createdAt: string;
  detectadoEm: string;
}

export type BatchStatus = 'saved' | 'pending' | 'failed';

interface RespostaCriarBatida {
  success?: boolean;
  code?: string;
  message?: string;
  batch_id?: string;
}

// ============================================================
// Helpers
// ============================================================

function getRetryDelay(retryCount: number): number {
  const delay = BASE_RETRY_DELAY_MS * Math.pow(2, Math.min(retryCount, 5));
  const jitter = delay * 0.2 * Math.random();
  return Math.min(delay + jitter, 3600000);
}

function excedeuTentativas(item: PendingBatch): boolean {
  return (item.retryCount || 0) >= MAX_RETRIES;
}

/** Ainda dentro do intervalo de espera (backoff) desde a última tentativa. */
function emEspera(item: PendingBatch): boolean {
  if (!item.lastAttempt) return false;
  const lastAttempt = new Date(item.lastAttempt).getTime();
  return Date.now() - lastAttempt < getRetryDelay(item.retryCount || 0);
}

/** Valida campos obrigatórios antes de enviar para a RPC */
function validateBatchInput(input: CreateBatchInput): string | null {
  if (!input.farm_id) return 'Fazenda não identificada';
  if (!input.supplement_id) return 'Suplemento é obrigatório';
  if (!input.created_by) return 'Usuário não identificado';
  if (!input.ingredients || input.ingredients.length === 0)
    return 'Ao menos 1 ingrediente é obrigatório';
  if (input.ingredients.some((i) => !Number.isFinite(i.quantity_used) || i.quantity_used <= 0))
    return 'Todos os ingredientes precisam de quantidade > 0';
  if (input.ingredients.some((i) => !i.ingredient_id))
    return 'Ingrediente sem ID';
  return null;
}

function montarPayload(input: CreateBatchInput, idempotencyKey: string) {
  return {
    ...input,
    idempotency_key: idempotencyKey,
    ingredients: input.ingredients.map((ing) => ({
      ingredient_id: ing.ingredient_id,
      quantity_used: ing.quantity_used,
      unit_cost_at_time: ing.unit_cost_at_time,
    })),
  };
}

function emitir(evento: string, detail: Record<string, unknown>) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(evento, { detail }));
  }
}

// ============================================================
// Fila e conflitos (toda escrita é atômica via `update`)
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

async function registrarFalhaTemporaria(id: string, erro: string): Promise<void> {
  await update(PENDING_BATCHES_KEY, (val: unknown) => {
    const queue = Array.isArray(val) ? (val as PendingBatch[]) : [];
    return queue.map((item) =>
      item.id === id
        ? {
            ...item,
            retryCount: (item.retryCount || 0) + 1,
            lastAttempt: new Date().toISOString(),
            syncError: erro,
          }
        : item,
    );
  });
}

async function listarConflitos(): Promise<BatidaEmConflito[]> {
  try {
    const lista = await get<BatidaEmConflito[]>(CONFLICTS_KEY);
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

async function removerConflito(id: string): Promise<void> {
  await update(CONFLICTS_KEY, (val: unknown) => {
    const lista = Array.isArray(val) ? (val as BatidaEmConflito[]) : [];
    return lista.filter((c) => c.id !== id);
  });
}

/** Move a batida da fila para a lista de conflitos (grava o conflito antes de remover). */
async function moverParaConflito(item: PendingBatch, motivo: string, codigo?: string): Promise<void> {
  const conflito: BatidaEmConflito = {
    id: item.id,
    data: item.data,
    motivo,
    codigo,
    createdAt: item.createdAt,
    detectadoEm: new Date().toISOString(),
  };
  await update(CONFLICTS_KEY, (val: unknown) => {
    const lista = Array.isArray(val) ? (val as BatidaEmConflito[]) : [];
    return [...lista.filter((c) => c.id !== item.id), conflito];
  });
  await removeFromQueue(item.id);
  emitir('batch:conflict', { id: item.id, motivo, codigo });
}

// ============================================================
// Sincronização (uma por vez)
// ============================================================

let syncEmAndamento: Promise<{ synced: number; failed: number }> | null = null;

async function executarSync(): Promise<{ synced: number; failed: number }> {
  const queue = await listPending();
  if (queue.length === 0) return { synced: 0, failed: 0 };

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { synced: 0, failed: queue.length };

  let synced = 0;
  let failed = 0;

  for (const item of queue) {
    if (excedeuTentativas(item)) {
      await moverParaConflito(
        item,
        `Não foi possível enviar após ${MAX_RETRIES} tentativas${item.syncError ? `: ${item.syncError}` : '.'}`,
      );
      failed++;
      continue;
    }
    if (emEspera(item)) continue;

    try {
      const { data, error } = await supabase.rpc('criar_batida', {
        p_dados: montarPayload(item.data, item.id),
      });
      if (error) throw error;
      // Sem corpo de resposta: trata como falha de comunicação, não como recusa.
      if (!data || typeof data !== 'object') throw new Error('Resposta vazia do servidor');

      const resposta = data as RespostaCriarBatida;
      if (resposta.success) {
        await removeFromQueue(item.id);
        synced++;
        emitir('batch:created', { batch_id: resposta.batch_id, idempotency_key: item.id });
      } else if (ehCodigoTemporario(resposta.code)) {
        await registrarFalhaTemporaria(item.id, resposta.message || resposta.code || 'Falha temporária no servidor');
        failed++;
      } else {
        // Recusa de negócio (ex.: ESTOQUE_INSUFICIENTE): não some, vira conflito.
        await moverParaConflito(item, resposta.message || 'O servidor recusou a batida.', resposta.code);
        failed++;
      }
    } catch (err: unknown) {
      await registrarFalhaTemporaria(item.id, err instanceof Error ? err.message : String(err));
      failed++;
    }
  }

  emitir('batch:sync-completed', { synced, failed });
  return { synced, failed };
}

/** Põe a batida na fila local (mesma idempotency_key) para envio automático. */
async function enfileirar(
  input: CreateBatchInput,
  idempotencyKey: string,
): Promise<{ status: BatchStatus; message: string }> {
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
    emitir('batch:queued', { id: idempotencyKey });
    return {
      status: 'pending',
      message: 'Sem conexão — batida enfileirada para sincronização automática',
    };
  } catch {
    return {
      status: 'failed',
      message: 'Erro ao salvar na fila offline: armazenamento local cheio',
    };
  }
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
   * - Recusa do servidor (`success: false`): devolve `failed` com a mensagem real
   *
   * @returns Objeto com { batch_id?, status, message, code? }
   */
  async createBatch(
    input: CreateBatchInput,
  ): Promise<{ batch_id?: string; status: BatchStatus; message: string; code?: string }> {
    // Validação local
    const validationError = validateBatchInput(input);
    if (validationError) {
      return { status: 'failed', message: validationError };
    }

    // Gera idempotency_key UUID v4 para esta operação
    const idempotencyKey = crypto.randomUUID();

    try {
      // Tenta via RPC transacional
      const { data, error } = await supabase.rpc('criar_batida', {
        p_dados: montarPayload(input, idempotencyKey),
      });

      if (error) throw error;
      // Sem corpo de resposta: trata como falha de comunicação, não como recusa.
      if (!data || typeof data !== 'object') throw new Error('Resposta vazia do servidor');

      const resposta = data as RespostaCriarBatida;
      if (!resposta.success && resposta.code !== 'NAO_AUTENTICADO' && ehCodigoTemporario(resposta.code)) {
        // Deadlock/timeout no servidor: nada foi gravado; vai para a fila e tenta de novo.
        return enfileirar(input, idempotencyKey);
      }
      if (!resposta.success) {
        return {
          status: 'failed',
          message:
            resposta.code === 'NAO_AUTENTICADO'
              ? 'Sua sessão expirou. Entre novamente para registrar a batida.'
              : resposta.message || 'Não foi possível registrar a batida.',
          code: resposta.code,
        };
      }

      emitir('batch:created', { batch_id: resposta.batch_id, idempotency_key: idempotencyKey });

      return {
        batch_id: resposta.batch_id,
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
          code: 'ESTOQUE_INSUFICIENTE',
        };
      }

      // Erro de ingrediente não encontrado — também definitivo
      if (msg.includes('INGREDIENTE_NAO_ENCONTRADO')) {
        return {
          status: 'failed',
          message: msg || 'Ingrediente não encontrado no banco',
          code: 'INGREDIENTE_NAO_ENCONTRADO',
        };
      }

      if (isNetworkError) {
        // Enfileira para sincronização posterior
        return enfileirar(input, idempotencyKey);
      }

      // Outros erros são considerados falha permanente
      return {
        status: 'failed',
        message: msg || 'Erro desconhecido ao criar batida',
      };
    }
  },

  /**
   * Sincroniza as batidas pendentes com o Supabase via RPC.
   *
   * - Usa a mesma idempotency_key da criação: reenvio não debita estoque 2x.
   * - Recusa de negócio ou tentativas esgotadas → lista de conflitos (não descarta).
   * - Falha de rede → mantém na fila com backoff.
   * - Chamadas simultâneas reaproveitam a sincronização em andamento.
   */
  async syncPendingBatches(): Promise<{ synced: number; failed: number }> {
    if (!syncEmAndamento) {
      syncEmAndamento = executarSync().finally(() => {
        syncEmAndamento = null;
      });
    }
    return syncEmAndamento;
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

  // ─── Conflitos ──────────────────────────────────────────────────────────

  /** Batidas recusadas pelo servidor ou que esgotaram as tentativas. */
  async listarConflitos(): Promise<BatidaEmConflito[]> {
    return listarConflitos();
  },

  /** Descarta de vez uma batida em conflito (o estoque não é alterado). */
  async descartarConflito(id: string): Promise<void> {
    await removerConflito(id);
    emitir('batch:conflict', { id, descartado: true });
  },

  /**
   * Devolve a batida em conflito para a fila (ex.: depois de repor o estoque)
   * e tenta sincronizar. Mantém a mesma idempotency_key.
   */
  async reenviarConflito(id: string): Promise<{ synced: number; failed: number }> {
    const conflito = (await listarConflitos()).find((c) => c.id === id);
    if (!conflito) return { synced: 0, failed: 0 };
    await addToQueue({ id: conflito.id, data: conflito.data, retryCount: 0, createdAt: conflito.createdAt });
    await removerConflito(id);
    emitir('batch:conflict', { id, reenviado: true });
    return batchSync.syncPendingBatches();
  },
};
