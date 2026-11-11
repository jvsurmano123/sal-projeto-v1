import { supabase } from '@/lib/supabase';
import { addToQueue, processQueue, type QueuedOperation, type QueueResult } from '@/lib/offlineQueue';

interface LotInput {
  name: string;
  animal_count: number;
  pasture_id: string | null;
  supplement_id: string | null;
  animal_category?: string;
  animal_sex?: string;
  average_weight_kg?: number;
  farm_id: string;
  breed_ids?: string[];
}

interface RespostaRpcLote {
  success: boolean;
  code: string;
  message: string;
  arquivado?: boolean;
}

export interface ResultadoExclusaoLote {
  /** LOTE_EXCLUIDO, LOTE_ARQUIVADO, LOTE_JA_ARQUIVADO ou PENDENTE_OFFLINE */
  code: string;
  message: string;
  /** true quando o lote tinha histórico e foi arquivado em vez de apagado */
  arquivado: boolean;
  offline: boolean;
}

/** Recusa de regra vinda do banco (ex.: lote ainda tem animais). */
export class LoteRecusadoError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'LoteRecusadoError';
    this.code = code;
  }
}

/** Recusas que não mudam numa nova tentativa: a fila offline descarta a operação. */
const RECUSAS_DEFINITIVAS = new Set(['LOTE_COM_ANIMAIS', 'PERMISSAO_NEGADA', 'LOTE_NAO_ENCONTRADO']);

/**
 * Exclui um lote pela RPC `excluir_lote`. O banco decide:
 * sem histórico → apaga; com histórico e 0 animais → arquiva; com animais → recusa.
 */
async function excluirLote(lotId: string, motivo?: string | null): Promise<ResultadoExclusaoLote> {
  const { data, error } = await supabase.rpc('excluir_lote', {
    p_lot_id: lotId,
    p_motivo: motivo?.trim() || null,
  });

  if (error) throw error;

  const result = data as RespostaRpcLote | null;
  if (!result?.success) {
    throw new LoteRecusadoError(result?.code || 'ERRO', result?.message || 'Não foi possível excluir o lote.');
  }

  return { code: result.code, message: result.message, arquivado: !!result.arquivado, offline: false };
}

async function desarquivarLote(lotId: string): Promise<{ code: string; message: string }> {
  const { data, error } = await supabase.rpc('desarquivar_lote', { p_lot_id: lotId });

  if (error) throw error;

  const result = data as RespostaRpcLote | null;
  if (!result?.success) {
    throw new LoteRecusadoError(result?.code || 'ERRO', result?.message || 'Não foi possível desarquivar o lote.');
  }

  return { code: result.code, message: result.message };
}

export const herdService = {
  async create(farmId: string, lotData: Omit<LotInput, 'farm_id'>) {
    const cleanData = {
      ...lotData,
      id: crypto.randomUUID(),
      farm_id: farmId,
      pasture_id: lotData.pasture_id === '' ? null : lotData.pasture_id,
      supplement_id: lotData.supplement_id === '' ? null : lotData.supplement_id,
    };

    // Offline: enfileira para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('lot', 'upsert', cleanData);
      return { id: cleanData.id, offline: true };
    }

    // Online: insere diretamente no Supabase
    const { error } = await supabase.from('lots').insert(cleanData);
    if (error) throw error;
    return { id: cleanData.id, offline: false };
  },

  async update(farmId: string, lotId: string, lotData: Partial<Omit<LotInput, 'farm_id'>>) {
    // Strip joined objects (pastures, supplements) before update
    const sanitized: Record<string, unknown> = { ...lotData };
    delete sanitized.pastures;
    delete sanitized.supplements;
    if (sanitized.pasture_id === '') sanitized.pasture_id = null;
    if (sanitized.supplement_id === '') sanitized.supplement_id = null;

    // Offline: enfileira para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('lot', 'upsert', { ...sanitized, id: lotId, farm_id: farmId });
      return { id: lotId, offline: true };
    }

    // Online: atualiza diretamente no Supabase
    const { error } = await supabase.from('lots').update(sanitized).eq('id', lotId);
    if (error) throw error;
    return { id: lotId, offline: false };
  },

  async delete(farmId: string, lotId: string, motivo?: string | null): Promise<ResultadoExclusaoLote> {
    // Offline: enfileira a exclusão; o banco decide (apagar/arquivar) ao sincronizar
    if (!navigator.onLine) {
      await addToQueue('lot', 'delete', { id: lotId, farm_id: farmId, motivo: motivo?.trim() || null });
      return {
        code: 'PENDENTE_OFFLINE',
        message: 'Exclusão salva offline. Ela será enviada quando a conexão voltar.',
        arquivado: false,
        offline: true,
      };
    }

    return excluirLote(lotId, motivo);
  },

  /** Devolve um lote arquivado às listas (só admin; exige conexão). */
  async desarquivar(lotId: string) {
    if (!navigator.onLine) {
      throw new Error('Conecte-se à internet para desarquivar o lote.');
    }
    return desarquivarLote(lotId);
  },

  async createBulk(farmId: string, lotsData: Omit<LotInput, 'farm_id'>[]) {
    const validLots = lotsData.filter(
      (l) => l.name && l.pasture_id && l.animal_count && l.animal_count > 0
    );

    if (validLots.length === 0) {
      throw new Error('Preencha os dados básicos (Nome, Pasto e Qtd) de pelo menos um lote.');
    }

    const lotsToInsert = validLots.map((l) => ({
      ...l,
      id: crypto.randomUUID(),
      farm_id: farmId,
      pasture_id: l.pasture_id === '' ? null : l.pasture_id,
      supplement_id: l.supplement_id === '' ? null : l.supplement_id,
    }));

    // Offline: enfileira cada lote para sincronização posterior
    if (!navigator.onLine) {
      for (const lot of lotsToInsert) {
        await addToQueue('lot', 'upsert', lot);
      }
      return { ids: lotsToInsert.map((l) => l.id), offline: true };
    }

    // Online: insere diretamente no Supabase
    const { error } = await supabase.from('lots').insert(lotsToInsert);
    if (error) throw error;
    return { ids: lotsToInsert.map((l) => l.id), offline: false };
  },

  /**
   * Sincroniza todas as operações pendentes de lotes da fila offline.
   * Processa apenas a entidade 'lot', sem afetar outras entidades.
   */
  async syncOfflineQueue(): Promise<QueueResult> {
    return processQueue(async (op: QueuedOperation): Promise<boolean> => {
      if (op.entity !== 'lot') return false;

      if (op.action === 'upsert') {
        const { error } = await supabase
          .from('lots')
          .upsert(op.payload, { onConflict: 'id' });
        if (error) throw error;
        return true;
      }

      if (op.action === 'delete') {
        const id = op.payload.id as string;
        const motivo = (op.payload.motivo as string | null | undefined) ?? null;
        try {
          await excluirLote(id, motivo);
        } catch (err) {
          // Recusa de regra não muda numa nova tentativa: tira da fila e avisa.
          if (err instanceof LoteRecusadoError && RECUSAS_DEFINITIVAS.has(err.code)) {
            if (err.code !== 'LOTE_NAO_ENCONTRADO') {
              const { toast } = await import('sonner');
              toast.warning(`Exclusão de lote não aplicada: ${err.message}`);
            }
            return true;
          }
          throw err;
        }
        return true;
      }

      return false;
    }, 'lot');
  },
};
