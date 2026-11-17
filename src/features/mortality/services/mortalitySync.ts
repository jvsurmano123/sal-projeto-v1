import { supabase } from '@/lib/supabase';
import { SyncEngine, type SyncEngineItem } from '@/lib/SyncEngine';
import type { DeathInput, RespostaRpcMorte } from '@/types';

export interface PendingDeath extends SyncEngineItem {
  farm_id: string;
  input: DeathInput;
  registered_by: string;
  registered_by_name: string;
  idempotency_key: string;
}

/** Prefixo das recusas do banco: o SyncEngine tira o item da fila em vez de tentar de novo. */
const PREFIXO_RECUSA = '[RECUSADO]';

/** Códigos de `registrar_morte` que podem mudar numa nova tentativa (o item fica na fila). */
const RECUSAS_TRANSITORIAS = new Set(['NAO_AUTENTICADO']);

/** Recusa de regra vinda de `registrar_morte` (success:false). */
export class MorteRecusadaError extends Error {
  readonly code: string;
  readonly motivo: string;

  constructor(code: string, motivo: string) {
    super(`${PREFIXO_RECUSA} ${motivo}`);
    this.name = 'MorteRecusadaError';
    this.code = code;
    this.motivo = motivo;
  }
}

/** Monta os parâmetros de `registrar_morte` (a mesma chave em toda tentativa). */
export function parametrosRegistrarMorte(
  farmId: string,
  input: DeathInput,
  registeredBy: string,
  registeredByName: string,
  idempotencyKey: string,
) {
  return {
    p_farm_id: farmId,
    p_lot_id: input.lot_id,
    p_quantity: input.quantity,
    p_death_date: input.death_date,
    p_cause: input.cause,
    p_cause_details: input.cause_details || null,
    p_notes: input.notes || null,
    p_registered_by: registeredBy,
    p_registered_by_name: registeredByName,
    p_idempotency_key: idempotencyKey,
    p_breed_id: input.breed_id || null,
    p_sex: input.sex || null,
  };
}

export class MortalitySyncEngine extends SyncEngine<PendingDeath> {
  private static _instance: MortalitySyncEngine;

  static getInstance(): MortalitySyncEngine {
    if (!this._instance) {
      this._instance = new MortalitySyncEngine();
    }
    return this._instance;
  }

  private constructor() {
    super({
      storageKey: 'pending_deaths_queue',
      maxRetries: 5,
      baseRetryMs: 30000,
      maxRetryMs: 3_600_000,
      maxQueueSize: 100,
      initialSyncOnLoad: true,
      // Padrões do SyncEngine + a recusa do banco (sai da fila e o usuário é avisado)
      nonRetryableErrorPatterns: [
        /^4\d\d$/,
        /violates foreign key/,
        /violates not-null/,
        /violates check constraint/,
        /validation.*fail/i,
        /não permitido/i,
        /já registrado/i,
        /^\[RECUSADO\]/,
      ],
    });
  }

  /**
   * Guarda a morte para enviar depois. `idempotencyKey` é a chave já gerada
   * para este registro (a mesma da tentativa online); sem ela, gera uma aqui.
   */
  async addPendingDeath(
    farmId: string,
    input: DeathInput,
    registeredBy: string,
    registeredByName: string,
    idempotencyKey?: string,
  ): Promise<string> {
    const chave = idempotencyKey || input.idempotency_key || crypto.randomUUID();

    // A mesma chave já está na fila (ex.: o usuário tentou de novo): não duplica
    const fila = await this.getQueue();
    const existente = fila.find((item) => item.idempotency_key === chave);
    if (existente) return existente.id;

    const item: PendingDeath = {
      id: crypto.randomUUID(),
      farm_id: farmId,
      input: { ...input, idempotency_key: chave },
      registered_by: registeredBy,
      registered_by_name: registeredByName,
      idempotency_key: chave,
      retryCount: 0,
      createdAt: new Date().toISOString(),
    };

    return this.addItem(item);
  }

  protected async syncItem(item: PendingDeath): Promise<boolean> {
    // Sem sessão o banco recusaria a morte; aqui ela fica adiada (não conta tentativa)
    // em vez de ir para a lista de falhas.
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Sem sessão ativa');

    const { data, error } = await supabase.rpc(
      'registrar_morte',
      parametrosRegistrarMorte(
        item.farm_id,
        item.input,
        item.registered_by,
        item.registered_by_name,
        item.idempotency_key,
      ),
    );

    if (error) throw error;

    const resposta = data as RespostaRpcMorte | null;
    if (!resposta) throw new Error('Resposta vazia de registrar_morte.');
    if (resposta.success || resposta.code === 'IDEMPOTENT') return true;

    // Recusa: não é marcada como sincronizada. Transitória fica na fila; as
    // demais saem dela e o usuário vê o motivo.
    if (RECUSAS_TRANSITORIAS.has(resposta.code)) {
      throw new Error(resposta.message || resposta.code);
    }
    const motivo = resposta.message || 'O servidor recusou o registro.';
    const { toast } = await import('sonner');
    toast.error('Morte registrada offline não foi aceita', {
      description: `${item.input.quantity} animal(is) em ${item.input.death_date}: ${motivo}`,
      duration: 10000,
    });
    throw new MorteRecusadaError(resposta.code || 'ERRO', motivo);
  }
}

export const mortalitySync = MortalitySyncEngine.getInstance();
