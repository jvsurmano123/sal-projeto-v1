import { supabase } from '@/lib/supabase';
import { getCachedData, cacheOfflineData } from '@/lib/CacheEngine';
import {
  addToQueue,
  processQueue,
  type QueuedOperation,
  type QueueResult,
} from '@/lib/offlineQueue';
import type { BirthInput, BirthRecord, BirthDetail } from '@/types';

export interface PendingBirthPayload {
  id: string; // id do nascimento (UUID v4)
  farm_id: string;
  input: BirthInput;
  registered_by: string;
  registered_by_name: string;
  createdAt: string;
}

/**
 * Persiste um nascimento no servidor (usado tanto online quanto no sync).
 * A lógica é idempotente: o `id` local é usado como PK do `births` e os
 * detalhes são recriados (delete + insert) a cada execução.
 */
async function persistBirth(payload: PendingBirthPayload): Promise<void> {
  const { id, farm_id, input, registered_by, registered_by_name } = payload;
  const totalQuantity = input.details.reduce((sum, d) => sum + d.quantity, 0);

  // 1. Descobre o nome do pasto para montar o lote "Bezerros - <pasto>"
  const { data: pasture } = await supabase
    .from('pastures')
    .select('name')
    .eq('id', input.pasture_id)
    .single();
  const lotName = `Bezerros - ${pasture?.name || 'Desconhecido'}`;

  const inputBreedIds = [...new Set(input.details.map((d) => d.breed_id))];

  // 2. Localiza (ou cria) o lote de bezerros do pasto — só entre lotes ativos:
  //    bezerro novo nunca entra num lote arquivado.
  const { data: foundLot } = await supabase
    .from('lots')
    .select('id, animal_count, breed_ids')
    .eq('pasture_id', input.pasture_id)
    .eq('name', lotName)
    .is('arquivado_em', null)
    .maybeSingle();

  let lotId: string;
  if (!foundLot) {
    const { data: newLot, error } = await supabase
      .from('lots')
      .insert({
        name: lotName,
        pasture_id: input.pasture_id,
        farm_id,
        animal_count: totalQuantity,
        animal_category: 'bezerro',
        breed_ids: inputBreedIds,
      })
      .select()
      .single();
    if (error) throw error;
    lotId = newLot.id;
  } else {
    const novaQuantidade = (foundLot.animal_count || 0) + totalQuantity;
    const mergedBreedIds = [...new Set([...(foundLot.breed_ids || []), ...inputBreedIds])];
    const { error } = await supabase
      .from('lots')
      .update({ animal_count: novaQuantidade, breed_ids: mergedBreedIds })
      .eq('id', foundLot.id);
    if (error) throw error;
    lotId = foundLot.id;
  }

  // 3. Upsert idempotente do nascimento usando o id local como PK
  const { error: birthError } = await supabase
    .from('births')
    .upsert(
      {
        id,
        pasture_id: input.pasture_id,
        lot_id: lotId,
        birth_date: input.birth_date,
        quantity: totalQuantity,
        notes: input.notes || null,
        farm_id,
        registered_by,
        registered_by_name,
      },
      { onConflict: 'id' },
    );
  if (birthError) throw birthError;

  // 4. Recria os detalhes (idempotência)
  await supabase.from('birth_details').delete().eq('birth_id', id);
  const detailInserts = input.details.map((d) => ({
    birth_id: id,
    breed_id: d.breed_id,
    sex: d.sex,
    quantity: d.quantity,
  }));
  const { error: detailsError } = await supabase
    .from('birth_details')
    .insert(detailInserts);
  if (detailsError) throw detailsError;
}

/**
 * Reverte um nascimento no servidor: remove detalhes + nascimento e
 * devolve a quantidade ao lote de bezerros.
 */
async function revertBirthOnServer(id: string): Promise<void> {
  const { data: birth } = await supabase
    .from('births')
    .select('lot_id, quantity')
    .eq('id', id)
    .single();

  const { error: detailsError } = await supabase
    .from('birth_details')
    .delete()
    .eq('birth_id', id);
  if (detailsError) throw detailsError;

  const { error } = await supabase.from('births').delete().eq('id', id);
  if (error) throw error;

  if (birth?.lot_id) {
    const { data: lot } = await supabase
      .from('lots')
      .select('animal_count')
      .eq('id', birth.lot_id)
      .single();

    if (lot) {
      const newCount = Math.max(0, (lot.animal_count || 0) - (birth.quantity || 0));
      await supabase
        .from('lots')
        .update({ animal_count: newCount })
        .eq('id', birth.lot_id);
    }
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

export const birthService = {
  /**
   * Registra um nascimento.
   * Offline: enfileira para sincronização posterior.
   * @returns o id do nascimento + flag `offline`.
   */
  async register(
    farmId: string,
    profile: { id: string; full_name: string },
    input: BirthInput,
  ): Promise<{ id: string; offline: boolean }> {
    const payload: PendingBirthPayload = {
      id: crypto.randomUUID(),
      farm_id: farmId,
      input,
      registered_by: profile.id,
      registered_by_name: profile.full_name,
      createdAt: new Date().toISOString(),
    };

    if (!navigator.onLine) {
      await addToQueue('birth', 'upsert', payload as unknown as Record<string, unknown>);
      return { id: payload.id, offline: true };
    }

    await persistBirth(payload);
    return { id: payload.id, offline: false };
  },

  /**
   * Reverte um nascimento.
   * Offline: enfileira a exclusão para sincronização posterior.
   */
  async revert(farmId: string, id: string): Promise<void> {
    if (!navigator.onLine) {
      await addToQueue('birth', 'delete', { id, farm_id: farmId });
      return;
    }
    await revertBirthOnServer(id);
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

        if (op.action === 'upsert') {
          await persistBirth(op.payload as unknown as PendingBirthPayload);
          return true;
        }

        if (op.action === 'delete') {
          await revertBirthOnServer(op.payload.id as string);
          return true;
        }

        return false;
      },
      'birth',
    );
  },
};
