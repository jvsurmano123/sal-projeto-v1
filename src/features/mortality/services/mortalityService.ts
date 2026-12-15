import { supabase } from '../../../lib/supabase';
import { descartar, enfileirar, listarPendencias } from '@/lib/outbox';
import { buscarTodasAsPaginas } from '@/lib/buscarTodasAsPaginas';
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

/** Morte ainda na outbox (o id do item é a chave de idempotência). */
export interface MortePendente {
  id: string;
  payload: PayloadMorte;
  /** Epoch ms do lançamento. */
  criadoEm: number;
  /** `falhou` = o servidor recusou; ainda não saiu do aparelho. */
  estado: 'pendente' | 'enviando' | 'falhou';
}

/** Mortes da fazenda que ainda não subiram (inclusive as com problema). */
export async function mortesPendentes(farmId?: string): Promise<MortePendente[]> {
  const itens = await listarPendencias();
  return itens
    .filter((i) => i.tipo === 'morte')
    .map((i) => ({ id: i.id, payload: i.payload as PayloadMorte, criadoEm: i.criadoEm, estado: i.estado }))
    .filter((m) => !farmId || m.payload.farm_id === farmId);
}

/** Converte uma morte da outbox em registro para exibição imediata na UI. */
export function pendingDeathToRecord(pendente: MortePendente, nomeDoLote?: string): DeathRecord {
  const { id, payload } = pendente;
  const input = payload.input;
  const nome = payload.lote_nome || nomeDoLote;
  return {
    id,
    farm_id: payload.farm_id,
    lot_id: input.lot_id,
    quantity: Number(input.quantity) || 0,
    death_date: input.death_date,
    cause: input.cause,
    cause_details: input.cause_details ?? null,
    notes: input.notes ?? null,
    registered_by: payload.registered_by,
    registered_by_name: payload.registered_by_name,
    created_at: new Date(pendente.criadoEm).toISOString(),
    breed_id: input.breed_id ?? null,
    sex: input.sex ?? null,
    envio: pendente.estado === 'falhou' ? 'problema' : 'aguardando',
    lots: nome ? { name: nome, pasture_id: '' } : null,
  };
}

/**
 * Morte pendente igual (mesmo lote, data e quantidade) a uma que o usuário está
 * lançando agora com OUTRA chave de idempotência: provável lançamento em
 * dobro (o formulário gera uma chave nova a cada abertura).
 */
export function acharMortePendenteIgual(pendentes: readonly MortePendente[], input: DeathInput): MortePendente | undefined {
  return pendentes.find(
    (m) =>
      // `falhou`: as cabeças já voltaram ao lote (efeito desfeito), não há baixa em dobro
      m.estado !== 'falhou' &&
      m.id !== input.idempotency_key &&
      m.payload.input.lot_id === input.lot_id &&
      m.payload.input.death_date === input.death_date &&
      Number(m.payload.input.quantity) === Number(input.quantity),
  );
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
    const data = await buscarTodasAsPaginas<Parameters<typeof mapearMorte>[0]>((de, ate) =>
      supabase.rpc('listar_mortes', { p_farm_id: farmId })
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(de, ate),
    );
    return data.map(mapearMorte);
  },

  async revertDeath(deathId: string): Promise<{ success: boolean; code: string; message: string; cancelado?: boolean }> {
    // Morte ainda na outbox: descarta antes de subir (sem RPC); as cabeças voltam ao lote
    const pendente = (await listarPendencias()).find((i) => i.tipo === 'morte' && i.id === deathId);
    if (pendente) {
      await descartar(pendente.id);
      return { success: true, code: 'MORTE_PENDENTE_CANCELADA', message: 'Morte pendente removida antes de ser enviada.', cancelado: true };
    }
    const { data, error } = await supabase.rpc('reverter_morte', {
      p_morte_id: deathId,
    });

    if (error) throw error;
    return data as any;
  },
};
