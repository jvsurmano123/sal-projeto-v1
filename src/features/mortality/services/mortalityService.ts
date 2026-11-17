import { supabase } from '../../../lib/supabase';
import { mortalitySync, parametrosRegistrarMorte } from './mortalitySync';
import { ehErroDeRede } from '@/features/herd/utils/erroDeRede';
import type { DeathRecord, DeathInput, RespostaRpcMorte } from '../../../types';

export interface ResultadoRegistroMorte extends RespostaRpcMorte {
  /** true quando ficou na fila do aparelho (sem conexão); ainda não foi aplicada. */
  offline?: boolean;
}

/**
 * Converte uma linha de `listar_mortes` em DeathRecord. Aceita linha já
 * convertida (o pré-cache guarda as linhas cruas da RPC na mesma chave).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapearMorte(row: any): DeathRecord {
  if (!row || typeof row !== 'object') return row;
  if ('lots' in row) return row as DeathRecord;
  return {
    id: row.id,
    farm_id: row.farm_id,
    lot_id: row.lot_id,
    quantity: row.quantity,
    death_date: row.death_date,
    cause: row.cause,
    cause_details: row.cause_details,
    notes: row.notes,
    registered_by: row.registered_by,
    registered_by_name: row.registered_by_name,
    created_at: row.created_at,
    synced_at: row.synced_at,
    breed_id: row.breed_id,
    sex: row.sex,
    lots: row.lot_name ? {
      name: row.lot_name,
      pasture_id: row.lot_pasture_id,
    } : null,
  } as DeathRecord;
}

const MENSAGEM_ENFILEIRADA =
  'Sem conexão: morte salva no aparelho. Ela será enviada quando a conexão voltar.';

export const mortalityService = {
  /**
   * Registra a morte pela RPC `registrar_morte`.
   * A chave de idempotência vem do formulário (ou é gerada aqui, uma vez) e é
   * a mesma em toda tentativa. Só vai para a fila offline sem conexão ou em
   * falha de rede; recusa do banco volta com `success:false` e a mensagem.
   */
  async registerDeath(
    farmId: string,
    input: DeathInput,
    registeredBy: string,
    registeredByName: string,
  ): Promise<ResultadoRegistroMorte> {
    const idempotencyKey = input.idempotency_key || crypto.randomUUID();
    const comChave: DeathInput = { ...input, idempotency_key: idempotencyKey };

    const enfileirar = async (): Promise<ResultadoRegistroMorte> => {
      await mortalitySync.addPendingDeath(farmId, comChave, registeredBy, registeredByName, idempotencyKey);
      return { success: true, code: 'MORTE_ENFILEIRADA', message: MENSAGEM_ENFILEIRADA, offline: true };
    };

    if (!navigator.onLine) return enfileirar();

    let resposta: { data: unknown; error: unknown };
    try {
      resposta = await supabase.rpc(
        'registrar_morte',
        parametrosRegistrarMorte(farmId, comChave, registeredBy, registeredByName, idempotencyKey),
      );
    } catch (err) {
      if (ehErroDeRede(err)) return enfileirar();
      throw err;
    }

    if (resposta.error) {
      if (ehErroDeRede(resposta.error)) return enfileirar();
      const e = resposta.error as { code?: string; message?: string };
      return { success: false, code: e.code || 'ERRO', message: e.message || 'Não foi possível registrar a morte.' };
    }

    const data = resposta.data as RespostaRpcMorte | null;
    if (!data) {
      return { success: false, code: 'SEM_RESPOSTA', message: 'O servidor não confirmou o registro da morte.' };
    }
    return data;
  },

  async listDeaths(farmId: string): Promise<DeathRecord[]> {
    const { data, error } = await supabase.rpc('listar_mortes', {
      p_farm_id: farmId,
    });

    if (error) throw error;
    if (!data || data.length === 0) return [];

    return data.map(mapearMorte);
  },

  async revertDeath(deathId: string): Promise<{ success: boolean; code: string; message: string }> {
    const { data, error } = await supabase.rpc('reverter_morte', {
      p_morte_id: deathId,
    });

    if (error) throw error;
    return data as any;
  },

  syncPendingDeaths: () => mortalitySync.processQueue(),
  getPendingDeathsCount: () => mortalitySync.getPendingCount(),
};
