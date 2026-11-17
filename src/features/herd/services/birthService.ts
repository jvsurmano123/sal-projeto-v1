import { supabase } from '@/lib/supabase';
import { lerTabela, type Escopo } from '@/lib/bancoLocal';
import {
  addToQueue,
  getQueue,
  processQueue,
  removeFromQueue,
  type QueuedOperation,
  type QueueResult,
} from '@/lib/offlineQueue';
import { ehErroDeRede } from '../utils/erroDeRede';
import { agregarNascimentosPorRaca, type ItemNascimentoPorRaca } from '../utils/lotesLocais';
import type { BirthInput, BirthRecord, BirthDetail, RespostaRpcNascimento } from '@/types';

export interface PendingBirthPayload {
  id: string; // id local do nascimento pendente (UUID v4)
  farm_id: string;
  input: BirthInput;
  /**
   * Chave de idempotência enviada à RPC `registrar_nascimento`. Gerada uma vez
   * por registro e reaproveitada em todas as tentativas. Operações enfileiradas
   * antes deste campo usam o `id` local como chave (também estável).
   */
  idempotency_key?: string;
  registered_by: string;
  registered_by_name: string;
  createdAt: string;
}

/** Recusa de regra vinda do banco (dado inválido, sem permissão, lote arquivado…). */
export class NascimentoRecusadoError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'NascimentoRecusadoError';
    this.code = code;
  }
}

/** Códigos que podem mudar numa nova tentativa (a operação fica na fila). */
const RECUSAS_TRANSITORIAS = new Set(['NAO_AUTENTICADO']);

function chaveDe(payload: PendingBirthPayload): string {
  return payload.idempotency_key || payload.input.idempotency_key || payload.id;
}

/**
 * Registra o nascimento pela RPC `registrar_nascimento`: soma os bezerros no
 * lote ativo do pasto (ou cria "Bezerros - <pasto>" se o pasto estiver vazio)
 * e grava `births` + `birth_details` na mesma transação. Idempotente pela chave.
 */
async function registrarNoServidor(payload: PendingBirthPayload): Promise<RespostaRpcNascimento> {
  const { farm_id, input } = payload;
  const { data, error } = await supabase.rpc('registrar_nascimento', {
    p_idempotency_key: chaveDe(payload),
    p_farm_id: farm_id,
    p_pasture_id: input.pasture_id,
    p_birth_date: input.birth_date,
    p_details: input.details.map((d) => ({ breed_id: d.breed_id, sex: d.sex, quantity: d.quantity })),
    p_notes: input.notes?.trim() || null,
  });
  if (error) throw error;

  const resposta = data as RespostaRpcNascimento | null;
  if (!resposta) throw new Error('Resposta vazia ao registrar o nascimento.');
  if (!resposta.success && resposta.code !== 'IDEMPOTENT') {
    throw new NascimentoRecusadoError(resposta.code || 'ERRO', resposta.message || 'Nascimento não registrado.');
  }
  return resposta;
}

/**
 * Reverte um nascimento pela RPC `reverter_nascimento` (só admin): subtrai do
 * lote e apaga o registro. Recusa (lote arquivado, animais insuficientes…)
 * vira NascimentoRecusadoError com a mensagem do banco.
 */
async function reverterNoServidor(birthId: string): Promise<RespostaRpcNascimento> {
  const { data, error } = await supabase.rpc('reverter_nascimento', { p_birth_id: birthId });
  if (error) throw error;

  const resposta = data as RespostaRpcNascimento | null;
  if (!resposta) throw new Error('Resposta vazia ao reverter o nascimento.');
  if (!resposta.success) {
    throw new NascimentoRecusadoError(resposta.code || 'ERRO', resposta.message || 'Nascimento não revertido.');
  }
  return resposta;
}

/** Avisa o usuário que uma operação offline foi recusada pelo banco (sai da fila). */
async function avisarRecusa(titulo: string, err: NascimentoRecusadoError): Promise<void> {
  const { toast } = await import('sonner');
  toast.error(titulo, { description: err.message, duration: 10000 });
}

function avisarFilaMudou(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('offline-queue:changed', { detail: { entity: 'birth' } }));
  }
}

/** Converte um payload pendente em registro para exibição imediata na UI. */
export function pendingBirthToRecord(payload: PendingBirthPayload): BirthRecord {
  const totalQuantity = payload.input.details.reduce((s, d) => s + d.quantity, 0);
  const details: BirthDetail[] = payload.input.details.map((d) => ({
    id: crypto.randomUUID(),
    birth_id: payload.id,
    breed_id: d.breed_id,
    sex: d.sex,
    quantity: d.quantity,
  }));
  return {
    id: payload.id,
    farm_id: payload.farm_id,
    pasture_id: payload.input.pasture_id,
    lot_id: null,
    birth_date: payload.input.birth_date,
    quantity: totalQuantity,
    details,
    notes: payload.input.notes || null,
    registered_by: payload.registered_by,
    registered_by_name: payload.registered_by_name,
    created_at: payload.createdAt,
  };
}

export type LotBirthBreakdownItem = ItemNascimentoPorRaca;

/**
 * Agrega os nascimentos de um lote por raça + sexo (ex: "15 Fêmeas Angus"),
 * lendo do banco local: os nascimentos do pacote de campo (com `details`) e as
 * raças. Funciona offline sem o lote ter sido aberto antes. O pacote traz os
 * nascimentos dos últimos 365 dias.
 */
async function getLotBirthBreakdown(escopo: Escopo | null, lotId: string): Promise<LotBirthBreakdownItem[]> {
  if (!escopo || !lotId) return [];
  const [nascimentos, racas] = await Promise.all([lerTabela('nascimentos', escopo), lerTabela('breeds', escopo)]);
  const detalhes = nascimentos
    .filter((n) => n.lot_id === lotId)
    .flatMap((n) => (Array.isArray(n.details) ? n.details : []));
  return agregarNascimentosPorRaca(detalhes, racas);
}

export interface ResultadoRegistroNascimento {
  id: string;
  offline: boolean;
  /** Lote que recebeu os bezerros (só online) */
  lotId?: string;
  /** true quando a RPC já tinha processado esta chave (reenvio) */
  jaProcessado?: boolean;
}

export const birthService = {
  /**
   * Registra um nascimento.
   * A chave de idempotência vem do formulário (`input.idempotency_key`) ou é
   * gerada aqui, uma vez; offline ou sem rede, o registro vai para a fila com a
   * mesma chave. Recusa do banco lança NascimentoRecusadoError (não enfileira).
   */
  async register(
    farmId: string,
    profile: { id: string; full_name: string },
    input: BirthInput,
  ): Promise<ResultadoRegistroNascimento> {
    const idempotencyKey = input.idempotency_key || crypto.randomUUID();
    const payload: PendingBirthPayload = {
      id: crypto.randomUUID(),
      farm_id: farmId,
      input: { ...input, idempotency_key: idempotencyKey },
      idempotency_key: idempotencyKey,
      registered_by: profile.id,
      registered_by_name: profile.full_name,
      createdAt: new Date().toISOString(),
    };

    const enfileirar = async (): Promise<ResultadoRegistroNascimento> => {
      await addToQueue('birth', 'upsert', payload as unknown as Record<string, unknown>);
      return { id: payload.id, offline: true };
    };

    if (!navigator.onLine) return enfileirar();

    try {
      const resposta = await registrarNoServidor(payload);
      return {
        id: resposta.birth_id ?? payload.id,
        offline: false,
        lotId: resposta.lot_id,
        jaProcessado: resposta.code === 'IDEMPOTENT',
      };
    } catch (err) {
      // Sem resposta do servidor: guarda com a mesma chave; se o servidor chegou
      // a gravar, o reenvio volta como IDEMPOTENT e nada é somado de novo.
      if (!(err instanceof NascimentoRecusadoError) && ehErroDeRede(err)) return enfileirar();
      throw err;
    }
  },

  /**
   * Reverte um nascimento.
   * Nascimento ainda pendente na fila: só sai da fila. Offline: enfileira a
   * reversão. Online: RPC `reverter_nascimento`; recusa lança NascimentoRecusadoError.
   */
  async revert(farmId: string, id: string): Promise<{ offline: boolean; cancelado: boolean }> {
    const fila = await getQueue();
    const pendente = fila.find(
      (op) => op.entity === 'birth' && op.action === 'upsert' && op.payload.id === id,
    );
    if (pendente) {
      await removeFromQueue(pendente.id);
      avisarFilaMudou();
      return { offline: true, cancelado: true };
    }

    if (!navigator.onLine) {
      await addToQueue('birth', 'delete', { id, farm_id: farmId });
      return { offline: true, cancelado: false };
    }
    await reverterNoServidor(id);
    return { offline: false, cancelado: false };
  },

  /**
   * Retorna o detalhamento de nascimentos do lote agregado por raça + sexo
   * (lido do banco local do escopo).
   */
  async getLotBirthBreakdown(escopo: Escopo | null, lotId: string): Promise<LotBirthBreakdownItem[]> {
    return getLotBirthBreakdown(escopo, lotId);
  },

  /**
   * Sincroniza as operações pendentes de nascimentos da fila offline.
   * Processa apenas a entidade 'birth'.
   */
  async syncOfflineQueue(): Promise<QueueResult> {
    return processQueue(
      async (op: QueuedOperation): Promise<boolean> => {
        if (op.entity !== 'birth') return false;

        try {
          if (op.action === 'upsert') {
            await registrarNoServidor(op.payload as unknown as PendingBirthPayload);
            return true;
          }

          if (op.action === 'delete') {
            await reverterNoServidor(op.payload.id as string);
            return true;
          }
        } catch (err) {
          // Recusa de regra não muda numa nova tentativa: sai da fila e o
          // usuário vê o motivo (nada é marcado como sincronizado em silêncio).
          if (err instanceof NascimentoRecusadoError && !RECUSAS_TRANSITORIAS.has(err.code)) {
            if (op.action === 'delete' && err.code === 'NAO_ENCONTRADO') return true;
            await avisarRecusa(
              op.action === 'upsert'
                ? 'Nascimento registrado offline não foi aceito'
                : 'Reversão de nascimento feita offline não foi aceita',
              err,
            );
            return true;
          }
          throw err;
        }

        return false;
      },
      'birth',
    );
  },
};
