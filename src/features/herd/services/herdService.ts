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
  animais_zerados?: number;
  animais_restaurados?: number;
}

export interface ResultadoExclusaoLote {
  /** LOTE_EXCLUIDO, LOTE_ARQUIVADO, LOTE_JA_ARQUIVADO ou PENDENTE_OFFLINE */
  code: string;
  message: string;
  /** true quando o lote foi arquivado (tinha histórico ou animais) em vez de apagado */
  arquivado: boolean;
  /** Animais zerados no arquivamento (guardados no lote arquivado) */
  animaisZerados: number;
  offline: boolean;
}

export interface ResultadoDesarquivamento {
  code: string;
  message: string;
  /** Animais devolvidos ao lote (os que foram zerados ao arquivar) */
  animaisRestaurados: number;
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
 * sem animais e sem histórico → apaga; com histórico → arquiva;
 * com animais → só arquiva (zerando a quantidade) se `zerarAnimais` vier true,
 * que é a confirmação explícita do usuário. Sem ela, recusa (LOTE_COM_ANIMAIS).
 */
async function excluirLote(
  lotId: string,
  motivo?: string | null,
  zerarAnimais = false,
): Promise<ResultadoExclusaoLote> {
  const { data, error } = await supabase.rpc('excluir_lote', {
    p_lot_id: lotId,
    p_motivo: motivo?.trim() || null,
    p_zerar_animais: zerarAnimais,
  });

  if (error) throw error;

  const result = data as RespostaRpcLote | null;
  if (!result?.success) {
    throw new LoteRecusadoError(result?.code || 'ERRO', result?.message || 'Não foi possível excluir o lote.');
  }

  return {
    code: result.code,
    message: result.message,
    arquivado: !!result.arquivado,
    animaisZerados: result.animais_zerados ?? 0,
    offline: false,
  };
}

async function desarquivarLote(lotId: string): Promise<ResultadoDesarquivamento> {
  const { data, error } = await supabase.rpc('desarquivar_lote', { p_lot_id: lotId });

  if (error) throw error;

  const result = data as RespostaRpcLote | null;
  if (!result?.success) {
    throw new LoteRecusadoError(result?.code || 'ERRO', result?.message || 'Não foi possível desarquivar o lote.');
  }

  return { code: result.code, message: result.message, animaisRestaurados: result.animais_restaurados ?? 0 };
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

  /**
   * `zerarAnimais`: o usuário confirmou que a quantidade do lote será zerada
   * para arquivá-lo. Sem essa confirmação, o banco recusa lote com animais.
   */
  async delete(
    farmId: string,
    lotId: string,
    motivo?: string | null,
    zerarAnimais = false,
  ): Promise<ResultadoExclusaoLote> {
    // Offline: enfileira a exclusão; o banco decide (apagar/arquivar) ao sincronizar
    if (!navigator.onLine) {
      await addToQueue('lot', 'delete', {
        id: lotId,
        farm_id: farmId,
        motivo: motivo?.trim() || null,
        zerar_animais: zerarAnimais,
      });
      return {
        code: 'PENDENTE_OFFLINE',
        message: 'Exclusão salva offline. Ela será enviada quando a conexão voltar.',
        arquivado: false,
        animaisZerados: 0,
        offline: true,
      };
    }

    return excluirLote(lotId, motivo, zerarAnimais);
  },

  /** Devolve um lote arquivado às listas, com os animais guardados (só admin; exige conexão). */
  async desarquivar(lotId: string): Promise<ResultadoDesarquivamento> {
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
        // Operações enfileiradas antes da 0030 não têm o campo: sem confirmação
        const zerarAnimais = op.payload.zerar_animais === true;
        try {
          await excluirLote(id, motivo, zerarAnimais);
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
