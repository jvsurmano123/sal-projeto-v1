import { supabase } from '@/lib/supabase';
import { getCachedData, cacheOfflineData } from '@/lib/CacheEngine';
import {
  addToQueue,
  comFilaTravada,
  getQueue,
  processQueue,
  removeFromQueue,
  type QueuedOperation,
  type QueueResult,
} from '@/lib/offlineQueue';
import { ehErroDeRede } from '../utils/erroDeRede';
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
  /**
   * Foi para a fila depois de um erro de rede numa tentativa online: o servidor
   * pode ter gravado. Cancelar este registro precisa conferir no servidor.
   */
  envio_incerto?: boolean;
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

/** Id no servidor do nascimento gravado com esta chave de idempotência (ou null). */
async function buscarNascimentoPelaChave(chave: string): Promise<string | null> {
  const { data, error } = await supabase.from('births').select('id').eq('idempotency_key', chave).maybeSingle();
  if (error) throw error;
  return (data as { id?: string } | null)?.id ?? null;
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

export interface LotBirthBreakdownItem {
  breed_id: string;
  breed_name: string;
  sex: 'macho' | 'femea';
  quantity: number;
}

type BirthDetailRow = {
  sex: 'macho' | 'femea';
  quantity: number;
  breed_id: string;
  births?: { lot_id: string; farm_id: string } | { lot_id: string; farm_id: string }[] | null;
  breeds?: { name: string } | { name: string }[] | null;
};

function breedNameOf(b: BirthDetailRow['breeds']): string {
  if (!b) return 'Desconhecida';
  if (Array.isArray(b)) return b[0]?.name || 'Desconhecida';
  return b.name || 'Desconhecida';
}

function aggregateBirthBreakdown(rows: BirthDetailRow[]): LotBirthBreakdownItem[] {
  const map = new Map<string, LotBirthBreakdownItem>();
  for (const d of rows) {
    const key = `${d.breed_id}:${d.sex}`;
    const existing = map.get(key);
    if (existing) {
      existing.quantity += d.quantity;
    } else {
      map.set(key, {
        breed_id: d.breed_id,
        breed_name: breedNameOf(d.breeds),
        sex: d.sex,
        quantity: d.quantity,
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) =>
      a.breed_name.localeCompare(b.breed_name, 'pt-BR') ||
      a.sex.localeCompare(b.sex, 'pt-BR'),
  );
}

/**
 * Agrega os nascimentos de um lote por raça + sexo (ex: "15 Fêmeas Angus").
 * Usa cache (CacheEngine) para funcionar offline.
 */
async function getLotBirthBreakdown(lotId: string): Promise<LotBirthBreakdownItem[]> {
  if (!lotId) return [];
  const cacheKey = `lot_births_breakdown_${lotId}`;

  const cached = await getCachedData<LotBirthBreakdownItem[]>(cacheKey);
  if (!navigator.onLine) return cached ?? [];

  try {
    const { data, error } = await supabase
      .from('birth_details')
      .select('sex, quantity, breed_id, births!inner(lot_id), breeds(name)')
      .eq('births.lot_id', lotId);

    if (error) throw error;

    const aggregated = aggregateBirthBreakdown((data || []) as unknown as BirthDetailRow[]);
    await cacheOfflineData(cacheKey, aggregated);
    return aggregated;
  } catch (err) {
    console.error('Error fetching birth breakdown:', err);
    return cached ?? [];
  }
}

/**
 * Pré-cacheia o detalhamento (raça + sexo) de nascimentos de TODOS os lotes
 * da fazenda, para que funcione offline sem precisar ter aberto cada lote antes.
 */
export async function preCacheBirthBreakdowns(farmId: string): Promise<void> {
  const { data, error } = await supabase
    .from('birth_details')
    .select('sex, quantity, breed_id, births!inner(lot_id, farm_id), breeds(name)')
    .eq('births.farm_id', farmId);

  if (error) throw error;

  const rows = (data || []) as unknown as BirthDetailRow[];

  const byLot = new Map<string, BirthDetailRow[]>();
  for (const r of rows) {
    const lotId = Array.isArray(r.births) ? r.births[0]?.lot_id : r.births?.lot_id;
    if (!lotId) continue;
    const group = byLot.get(lotId);
    if (group) group.push(r);
    else byLot.set(lotId, [r]);
  }

  for (const [lotId, lotRows] of byLot) {
    await cacheOfflineData(`lot_births_breakdown_${lotId}`, aggregateBirthBreakdown(lotRows));
  }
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

    const enfileirar = async (envioIncerto = false): Promise<ResultadoRegistroNascimento> => {
      const item = envioIncerto ? { ...payload, envio_incerto: true } : payload;
      await addToQueue('birth', 'upsert', item as unknown as Record<string, unknown>);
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
      if (!(err instanceof NascimentoRecusadoError) && ehErroDeRede(err)) return enfileirar(true);
      throw err;
    }
  },

  /**
   * Reverte um nascimento.
   *
   * Nascimento ainda pendente na fila: sai da fila com a fila travada (nenhum
   * envio dele em andamento). Se ele pode ter chegado ao servidor (já houve
   * tentativa de envio, ou foi para a fila depois de erro de rede), confere pela
   * chave de idempotência: se o servidor gravou, reverte lá; offline, enfileira
   * a reversão pela chave. Só diz "removido antes de ser enviado" quando é verdade.
   *
   * Nascimento já no servidor: offline enfileira a reversão; online chama
   * `reverter_nascimento` (recusa lança NascimentoRecusadoError).
   */
  async revert(farmId: string, id: string): Promise<{ offline: boolean; cancelado: boolean }> {
    const acharPendente = async () =>
      (await getQueue()).find((op) => op.entity === 'birth' && op.action === 'upsert' && op.payload.id === id);

    const antes = await acharPendente();
    if (antes) {
      const chave = chaveDe(antes.payload as unknown as PendingBirthPayload);
      return comFilaTravada(async () => {
        const pendente = await acharPendente();
        const podeTerSidoEnviado =
          !pendente ||
          (pendente.retryCount || 0) > 0 ||
          (pendente.payload as unknown as PendingBirthPayload).envio_incerto === true;
        if (pendente) {
          await removeFromQueue(pendente.id);
          avisarFilaMudou();
        }
        if (!podeTerSidoEnviado) return { offline: true, cancelado: true };

        if (!navigator.onLine) {
          await addToQueue('birth', 'delete', { id, farm_id: farmId, idempotency_key: chave });
          return { offline: true, cancelado: false };
        }
        const idNoServidor = await buscarNascimentoPelaChave(chave);
        if (!idNoServidor) return { offline: false, cancelado: true };
        await reverterNoServidor(idNoServidor);
        return { offline: false, cancelado: false };
      });
    }

    if (!navigator.onLine) {
      await addToQueue('birth', 'delete', { id, farm_id: farmId });
      return { offline: true, cancelado: false };
    }
    await reverterNoServidor(id);
    return { offline: false, cancelado: false };
  },

  /**
   * Retorna o detalhamento de nascimentos do lote agregado por raça + sexo.
   */
  async getLotBirthBreakdown(lotId: string): Promise<LotBirthBreakdownItem[]> {
    return getLotBirthBreakdown(lotId);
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
            // Cancelamento de um nascimento que pode ou não ter chegado: acha pela chave.
            const chave = op.payload.idempotency_key as string | undefined;
            const idNoServidor = chave ? await buscarNascimentoPelaChave(chave) : (op.payload.id as string);
            if (!idNoServidor) return true;
            await reverterNoServidor(idNoServidor);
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
