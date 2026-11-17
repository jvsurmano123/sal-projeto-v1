import { supabase } from '../../../lib/supabase';
import { enfileirar } from '@/lib/outbox';
import type { PayloadMorte } from '@/lib/outbox/executores/rebanho';
import type { DeathRecord, DeathInput, RespostaRpcMorte } from '../../../types';

export interface ResultadoRegistroMorte extends RespostaRpcMorte {
  /** true quando foi salva sem conexão; ainda não chegou ao servidor. */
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

/** Mensagem do lançamento salvo no aparelho (com ou sem conexão). */
export function mensagemMorteSalva(online: boolean): string {
  return online
    ? 'Morte salva. Ela está sendo enviada ao servidor.'
    : 'Sem conexão: morte salva no aparelho. Ela será enviada quando a conexão voltar.';
}

export const mortalityService = {
  /**
   * Registra a morte: grava na outbox (no aparelho) e o envio é feito pelo
   * executor `morte` (RPC `registrar_morte`), com a chave de idempotência do
   * formulário como id do item — reabrir/reenviar nunca debita duas vezes.
   * Recusa do banco aparece em "Pendências com problema" (nada some em silêncio).
   * Só rejeita se não conseguiu salvar (`ErroOutboxCheia`, `ErroSemEspaco`).
   */
  async registerDeath(
    farmId: string,
    input: DeathInput,
    registeredBy: string,
    registeredByName: string,
    opcoes: { loteNome?: string } = {},
  ): Promise<ResultadoRegistroMorte> {
    const idempotencyKey = input.idempotency_key || crypto.randomUUID();
    const payload: PayloadMorte = {
      farm_id: farmId,
      input: { ...input, idempotency_key: idempotencyKey },
      registered_by: registeredBy,
      registered_by_name: registeredByName,
      lote_nome: opcoes.loteNome,
    };
    await enfileirar('morte', payload, { id: idempotencyKey, usuarioId: registeredBy, farmId });
    const online = typeof navigator === 'undefined' || navigator.onLine !== false;
    return { success: true, code: 'MORTE_SALVA', message: mensagemMorteSalva(online), offline: !online };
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
};
