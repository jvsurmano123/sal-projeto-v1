import { supabase } from '@/lib/supabase';
import { addToQueue, processQueue, type QueuedOperation, type QueueResult } from '@/lib/offlineQueue';
import { chamarRpc, exigirInternet } from '@/lib/acoesOnline';

/** Dados editáveis de um insumo. Estoque e mínimo em kg; custo em R$/ton. */
export interface DadosInsumo {
  name: string;
  unit_cost: number;
  min_stock: number;
  /** Só no cadastro: o estoque depois muda por batidas (e exclusão de batidas). */
  current_stock?: number;
}

/** Unidade única de estoque e fabricação (contrato, seção 1.6). */
export const UNIDADE_ESTOQUE = 'kg';

export const supplementsService = {
  /**
   * Cria um novo suplemento.
   * Se estiver offline, enfileira para sincronização posterior.
   * @returns o suplemento criado (com `offline: true` se ficou pendente)
   */
  async create(farmId: string, name: string, consumptionGDay: number) {
    const id = crypto.randomUUID();
    const payload = {
      id,
      name,
      consumption_g_day: consumptionGDay,
      farm_id: farmId,
    };

    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('supplement', 'upsert', payload);
      return { ...payload, offline: true };
    }

    // Online: salva diretamente no Supabase
    const { error } = await supabase.from('supplements').insert(payload);
    if (error) throw error;
    return { ...payload, offline: false };
  },

  /**
   * Exclui um suplemento.
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async delete(id: string) {
    // Offline: enfileira a exclusão
    if (!navigator.onLine) {
      await addToQueue('supplement', 'delete', { id });
      return;
    }

    // Online: deleta diretamente no Supabase
    const { error } = await supabase.from('supplements').delete().eq('id', id);
    if (error) throw error;
  },

  /**
   * Sincroniza todas as operações pendentes de suplementos da fila offline.
   * Processa apenas a entidade 'supplement', sem afetar outras entidades.
   */
  async syncOfflineQueue(): Promise<QueueResult> {
    return processQueue(async (op: QueuedOperation): Promise<boolean> => {
      if (op.entity !== 'supplement') return false;

      if (op.action === 'upsert') {
        const { error } = await supabase
          .from('supplements')
          .upsert(op.payload, { onConflict: 'id' });
        if (error) throw error;
        return true;
      }

      if (op.action === 'delete') {
        const id = op.payload.id as string;
        const { error } = await supabase.from('supplements').delete().eq('id', id);
        if (error) throw error;
        return true;
      }

      return false;
    }, 'supplement');
  },

  // ─── Estoque (exige internet) ───────────────────────────────────────────

  /**
   * Exclui uma batida e devolve ao estoque o que ela consumiu (RPC `excluir_batida`, só admin).
   */
  async excluirBatida(batchId: string) {
    return chamarRpc(
      'excluir_batida',
      { p_batch_id: batchId },
      { acao: 'excluir a batida', mensagemPadrao: 'Não foi possível excluir a batida.' },
    );
  },

  /** Cadastra um insumo (unidade sempre kg). */
  async criarInsumo(farmId: string, dados: DadosInsumo) {
    exigirInternet('cadastrar insumos');
    const { error } = await supabase.from('supplement_ingredients').insert({
      farm_id: farmId,
      name: dados.name.trim(),
      unit: UNIDADE_ESTOQUE,
      unit_cost: dados.unit_cost,
      current_stock: dados.current_stock ?? 0,
      min_stock: dados.min_stock,
    });
    if (error) throw error;
  },

  /** Atualiza nome, custo e mínimo de um insumo (o estoque não é editado aqui). */
  async atualizarInsumo(id: string, dados: DadosInsumo) {
    exigirInternet('editar insumos');
    const { data, error } = await supabase
      .from('supplement_ingredients')
      .update({
        name: dados.name.trim(),
        unit: UNIDADE_ESTOQUE,
        unit_cost: dados.unit_cost,
        min_stock: dados.min_stock,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('Insumo não encontrado ou sem permissão para editá-lo.');
  },

  /** Exclui um insumo. Falha se ele estiver em fórmulas ou batidas. */
  async excluirInsumo(id: string) {
    exigirInternet('excluir insumos');
    const { data, error } = await supabase
      .from('supplement_ingredients')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) {
      if (error.code === '23503') {
        throw new Error('Este insumo está em fórmulas ou batidas e não pode ser excluído.');
      }
      throw error;
    }
    if (!data || data.length === 0) throw new Error('Insumo não encontrado ou sem permissão para excluí-lo.');
  },
};
