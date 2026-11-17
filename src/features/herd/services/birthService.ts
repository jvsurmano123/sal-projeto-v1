import { supabase } from '@/lib/supabase';
import { getCachedData, cacheOfflineData } from '@/lib/CacheEngine';
import { descartar, enfileirar, listarPendencias } from '@/lib/outbox';
import type { PayloadNascimento, PayloadNascimentoReverter } from '@/lib/outbox/executores/rebanho';
import type { QueueResult } from '@/lib/offlineQueue';
import type { BirthInput, BirthRecord, BirthDetail, RespostaRpcNascimento } from '@/types';

/** Nascimento ainda na outbox (o id do item é a chave de idempotência). */
export interface NascimentoPendente {
  id: string;
  payload: PayloadNascimento;
  /** Epoch ms do lançamento. */
  criadoEm: number;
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

/** Converte um nascimento ainda na outbox em registro para exibição imediata na UI. */
export function pendingBirthToRecord(pendente: NascimentoPendente): BirthRecord {
  const { id, payload } = pendente;
  const totalQuantity = payload.input.details.reduce((s, d) => s + d.quantity, 0);
  const details: BirthDetail[] = payload.input.details.map((d, i) => ({
    id: `${id}-${i}`,
    birth_id: id,
    breed_id: d.breed_id,
    sex: d.sex,
    quantity: d.quantity,
  }));
  return {
    id,
    farm_id: payload.farm_id,
    pasture_id: payload.input.pasture_id,
    lot_id: typeof payload.lote_previsto_id === 'string' ? payload.lote_previsto_id : null,
    birth_date: payload.input.birth_date,
    quantity: totalQuantity,
    details,
    notes: payload.input.notes || null,
    registered_by: payload.registered_by,
    registered_by_name: payload.registered_by_name,
    created_at: new Date(pendente.criadoEm).toISOString(),
  };
}

/** Nascimentos da fazenda que ainda não subiram (inclusive os com problema). */
export async function nascimentosPendentes(farmId?: string): Promise<NascimentoPendente[]> {
  const itens = await listarPendencias();
  return itens
    .filter((i) => i.tipo === 'nascimento')
    .map((i) => ({ id: i.id, payload: i.payload as PayloadNascimento, criadoEm: i.criadoEm }))
    .filter((n) => !farmId || n.payload.farm_id === farmId);
}

/** ids de nascimentos com reversão ainda não enviada. */
export async function reversoesDeNascimentoPendentes(): Promise<Set<string>> {
  const itens = await listarPendencias();
  return new Set(
    itens
      .filter((i) => i.tipo === 'nascimento_reverter')
      .map((i) => (i.payload as PayloadNascimentoReverter).birth_id),
  );
}

function estaOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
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
  /** id do item na outbox (é a chave de idempotência do nascimento). */
  id: string;
  /** true quando foi salvo sem conexão. */
  offline: boolean;
}

export interface OpcoesRegistroNascimento {
  /**
   * Lote ativo do pasto agora (visão otimista): `string` = soma nele; `null` =
   * pasto vazio; ausente = desconhecido. Só para o efeito local e a ordem de
   * envio; o servidor decide de novo ao receber.
   */
  lotePrevistoId?: string | null;
  pastoNome?: string;
}

export const birthService = {
  /**
   * Registra um nascimento: grava na outbox (`nascimento`) com a chave de
   * idempotência do formulário (ou gerada aqui, uma vez) como id do item. O
   * executor chama `registrar_nascimento`; reenvio volta IDEMPOTENT e nada é
   * somado de novo. Recusa do banco aparece em "Pendências com problema".
   * Só rejeita se não conseguiu salvar (`ErroOutboxCheia`, `ErroSemEspaco`).
   */
  async register(
    farmId: string,
    profile: { id: string; full_name: string },
    input: BirthInput,
    opcoes: OpcoesRegistroNascimento = {},
  ): Promise<ResultadoRegistroNascimento> {
    const idempotencyKey = input.idempotency_key || crypto.randomUUID();
    const payload: PayloadNascimento = {
      farm_id: farmId,
      input: { ...input, idempotency_key: idempotencyKey },
      registered_by: profile.id,
      registered_by_name: profile.full_name,
      pasto_nome: opcoes.pastoNome,
    };
    if (opcoes.lotePrevistoId !== undefined) payload.lote_previsto_id = opcoes.lotePrevistoId;
    await enfileirar('nascimento', payload, { id: idempotencyKey, usuarioId: profile.id, farmId });
    return { id: idempotencyKey, offline: !estaOnline() };
  },

  /**
   * Reverte um nascimento (só admin).
   * Nascimento ainda na outbox: é descartado antes de subir. Sem conexão: a
   * reversão vai para a outbox (`nascimento_reverter`). Online: RPC
   * `reverter_nascimento` direto (o admin vê a recusa na hora).
   */
  async revert(farmId: string, id: string): Promise<{ offline: boolean; cancelado: boolean }> {
    const pendente = (await listarPendencias()).find((i) => i.tipo === 'nascimento' && i.id === id);
    if (pendente) {
      await descartar(pendente.id);
      return { offline: true, cancelado: true };
    }

    if (!estaOnline()) {
      const payload: PayloadNascimentoReverter = { birth_id: id, farm_id: farmId };
      await enfileirar('nascimento_reverter', payload, { farmId });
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
   * @deprecated A fila genérica (`hermes_offline_queue`) não é mais usada pelos
   * nascimentos: as operações pendentes foram migradas para a outbox
   * (`migradoresRebanho`), que faz o envio. Fica vazio só porque `App.tsx`
   * ainda chama; a integração remove.
   */
  async syncOfflineQueue(): Promise<QueueResult> {
    return { synced: 0, failed: 0, total: 0 };
  },
};
