import { supabase } from '@/lib/supabase';
import { addToQueue, processQueue, type QueuedOperation, type QueueResult } from '@/lib/offlineQueue';
import { chamarRpc, exigirInternet, type RespostaRpc } from '@/lib/acoesOnline';
import { cacheOfflineData, getCachedData } from '@/lib/CacheEngine';
import { pacoteTemConjunto, type Escopo } from '@/lib/bancoLocal';
import { lerFormulaLocal, type FormulaComInsumo } from '../lib/estoqueLocal';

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

/** Resposta de `registrar_entrada_estoque` e `ajustar_estoque` (migration 0039). */
export interface RespostaEstoque extends RespostaRpc {
  /** Saldo do insumo depois da operação, em kg. */
  current_stock?: number;
}

/** Papéis que lançam entrada e ajustam o saldo do estoque (o servidor confere de novo). */
export const PAPEIS_GESTAO_ESTOQUE = ['admin', 'controller'] as const;

/**
 * Lê uma quantidade digitada em pt-BR ou en ("1.250,5", "1250,5" ou "1250.5").
 * Vazio ou inválido → NaN.
 */
export function lerQuantidadeKg(texto: string): number {
  const limpo = texto.trim().replace(/\s/g, '');
  if (!limpo) return Number.NaN;
  if (limpo.includes(',')) return Number(limpo.replace(/\./g, '').replace(',', '.'));
  // "1.250" (milhar pt-BR) → 1250; "1250.5" → 1250,5
  if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) return Number(limpo.replace(/\./g, ''));
  return Number(limpo);
}

/** Arredonda para `casas` decimais (evita 0,1 + 0,2 = 0,30000000000000004 na tela). */
export function arredondar(valor: number, casas = 2): number {
  const fator = 10 ** casas;
  return Math.round(valor * fator) / fator;
}

/**
 * % de inclusão de cada ingrediente na fórmula, com 2 casas.
 * (Com 1 casa, três ingredientes iguais somavam 99,9%.)
 */
export function percentuaisDeInclusao(gramas: number[]): number[] {
  const total = gramas.reduce((s, g) => s + g, 0);
  return gramas.map((g) => (total > 0 ? arredondar((g / total) * 100, 2) : 0));
}

/** De onde veio uma leitura: servidor, banco do aparelho (pacote) ou cache antigo. */
export type OrigemLeitura = 'servidor' | 'local' | 'cache';

export interface ResultadoFormula {
  linhas: FormulaComInsumo[];
  origem: OrigemLeitura;
}

export function podeGerirEstoque(role: string | null | undefined): boolean {
  return !!role && (PAPEIS_GESTAO_ESTOQUE as readonly string[]).includes(role);
}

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

  // ─── Leitura ──────────────────────────────────────────────────────────────

  /**
   * Fórmula de um suplemento, com o insumo de cada linha (nome, unidade, custo).
   *
   * Online: servidor (e renova o cache antigo, que ainda serve de último
   * recurso enquanto o servidor não manda fórmulas no pacote). Offline ou erro:
   * banco do aparelho, se o pacote já trouxe as fórmulas (migration 0041);
   * senão, o cache antigo em `chaveCacheAntigo`.
   *
   * `null` = não deu para saber a fórmula (diferente de fórmula vazia): quem
   * salva a fórmula não pode tratar isso como "sem ingredientes".
   */
  async lerFormula(
    supplementId: string,
    opcoes: { escopo: Escopo | null; chaveCacheAntigo?: string },
  ): Promise<ResultadoFormula | null> {
    if (navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('supplement_formulas')
          .select('*, ingredient:ingredient_id (name, unit, unit_cost)')
          .eq('supplement_id', supplementId);
        if (error) throw error;
        const linhas = (data ?? []) as FormulaComInsumo[];
        if (opcoes.chaveCacheAntigo) await cacheOfflineData(opcoes.chaveCacheAntigo, linhas).catch(() => {});
        return { linhas, origem: 'servidor' };
      } catch {
        // Rede caiu ou o servidor falhou: segue para o aparelho.
      }
    }
    if (opcoes.escopo && (await pacoteTemConjunto(opcoes.escopo, 'supplement_formulas'))) {
      return { linhas: await lerFormulaLocal(opcoes.escopo, supplementId), origem: 'local' };
    }
    if (opcoes.chaveCacheAntigo) {
      const cache = await getCachedData<FormulaComInsumo[]>(opcoes.chaveCacheAntigo).catch(() => null);
      if (Array.isArray(cache)) return { linhas: cache, origem: 'cache' };
    }
    return null;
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

  /**
   * Atualiza nome, custo e mínimo de um insumo.
   *
   * O estoque não é editado aqui (use `registrarEntrada`/`ajustarSaldo`), e a
   * unidade também não: ela não é editável na tela, e regravá-la em silêncio
   * mudaria o rótulo de um dado que a equipe não mandou mudar (nota da 0036;
   * a 0032a já passou os dados de produção de 'ton' para 'kg').
   */
  async atualizarInsumo(id: string, dados: DadosInsumo) {
    exigirInternet('editar insumos');
    const { data, error } = await supabase
      .from('supplement_ingredients')
      .update({
        name: dados.name.trim(),
        unit_cost: dados.unit_cost,
        min_stock: dados.min_stock,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('Insumo não encontrado ou sem permissão para editá-lo.');
  },

  /**
   * Entrada de estoque (compra, recebimento): soma `quantidadeKg` ao saldo.
   * RPC `registrar_entrada_estoque`, só admin/controller, exige internet.
   */
  async registrarEntrada(ingredientId: string, quantidadeKg: number, observacao?: string | null) {
    const obs = observacao?.trim();
    return chamarRpc<RespostaEstoque>(
      'registrar_entrada_estoque',
      { p_ingredient_id: ingredientId, p_quantidade: quantidadeKg, p_observacao: obs ? obs : null },
      { acao: 'lançar entrada de estoque', mensagemPadrao: 'Não foi possível lançar a entrada de estoque.' },
    );
  },

  /**
   * Ajuste de saldo (inventário): troca o saldo pelo valor contado, com motivo
   * obrigatório. RPC `ajustar_estoque`, só admin/controller, exige internet.
   */
  async ajustarSaldo(ingredientId: string, novoSaldoKg: number, motivo: string) {
    return chamarRpc<RespostaEstoque>(
      'ajustar_estoque',
      { p_ingredient_id: ingredientId, p_novo_saldo: novoSaldoKg, p_motivo: motivo.trim() },
      { acao: 'ajustar o saldo do estoque', mensagemPadrao: 'Não foi possível ajustar o saldo.' },
    );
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
