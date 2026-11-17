/**
 * Leituras de fabricação e estoque no banco local (pacote de campo, 0041).
 *
 * As telas de Fabricação, Estoque e Suplementos (fórmulas) leem do servidor
 * quando estão online. Quando o servidor falha ou o aparelho está offline,
 * caem aqui, com os mesmos joins que o servidor fazia montados em JS.
 *
 * Só LEITURA. As escritas (criar_batida, ajustar_estoque,
 * registrar_entrada_estoque) e o efeito otimista no estoque são da outbox.
 */
import { getCachedData } from '@/lib/CacheEngine';
import {
  lerTabela,
  ordenarPorNome,
  pacoteTemConjunto,
  type BatidaFabricacao,
  type Escopo,
  type FormulaSuplemento,
  type InsumoEstoque,
  type TabelaDoPacote,
} from '@/lib/bancoLocal';
import { semEscopo } from '@/lib/gestaoLocal';

/**
 * Lê do banco local se o pacote já trouxe `tabela`; senão (servidor ainda sem
 * a 0041), cai no cache antigo que a tela guardava em `chaveCacheAntigo`
 * (envelope `{ data }` do useOfflineData). Sem nenhum dos dois: lista vazia.
 */
export async function lerLocalOuCacheAntigo<T>(
  escopo: Escopo,
  tabela: TabelaDoPacote,
  chaveCacheAntigo: string,
  lerLocal: () => Promise<T[]>,
): Promise<T[]> {
  if (await pacoteTemConjunto(escopo, tabela)) return lerLocal();
  try {
    const cache = await getCachedData<{ data?: T[] }>(chaveCacheAntigo);
    return Array.isArray(cache?.data) ? cache.data : [];
  } catch {
    return [];
  }
}

/** Insumos da fazenda em ordem de nome (como `order('name')`). */
export async function lerInsumosLocais(escopo: Escopo, farmId: string | null | undefined): Promise<InsumoEstoque[]> {
  const linhas = (await lerTabela('supplement_ingredients', escopo))
    .filter((i) => !farmId || i.farm_id === farmId)
    .map((i) => semEscopo(i) as InsumoEstoque);
  return ordenarPorNome(linhas);
}

/** Linha de fórmula com o insumo embutido, como `select('*, ingredient:ingredient_id (name, unit, unit_cost)')`. */
export type FormulaComInsumo = FormulaSuplemento & {
  ingredient: Pick<InsumoEstoque, 'name' | 'unit' | 'unit_cost'> | null;
};

/** Fórmula de um suplemento, com o insumo de cada linha. */
export async function lerFormulaLocal(escopo: Escopo, supplementId: string): Promise<FormulaComInsumo[]> {
  const [formulas, insumos] = await Promise.all([
    lerTabela('supplement_formulas', escopo),
    lerTabela('supplement_ingredients', escopo),
  ]);
  const insumoPorId = new Map(insumos.map((i) => [i.id, i]));
  return formulas
    .filter((f) => f.supplement_id === supplementId)
    .map((f) => {
      const insumo = insumoPorId.get(f.ingredient_id);
      return {
        ...(semEscopo(f) as FormulaSuplemento),
        ingredient: insumo ? { name: insumo.name, unit: insumo.unit, unit_cost: insumo.unit_cost } : null,
      };
    });
}

/** Insumo usado numa batida, como `select('quantity_used, unit_cost_at_time, ingredient:ingredient_id(name)')`. */
export interface InsumoDaBatidaComNome {
  quantity_used: number;
  unit_cost_at_time: number | null;
  ingredient: { name: string } | null;
}

/** Batida com o suplemento embutido, como `select('*, supplement:supplement_id(name)')`. */
export type BatidaComSuplemento = BatidaFabricacao & { supplement: { name: string } | null };

/**
 * Batidas da fazenda, mais recentes primeiro (como `order('batch_date', desc).limit(limite)`).
 * O aparelho só tem as batidas da janela do pacote (365 dias).
 */
export async function lerBatidasLocais(
  escopo: Escopo,
  farmId: string | null | undefined,
  limite = 100,
): Promise<BatidaComSuplemento[]> {
  const [batidas, suplementos] = await Promise.all([
    lerTabela('supplement_batches', escopo),
    lerTabela('supplements', escopo),
  ]);
  const nomeDoSuplemento = new Map(suplementos.map((s) => [s.id, s.name]));
  return batidas
    .filter((b) => !farmId || b.farm_id === farmId)
    .sort((a, b) => (b.batch_date ?? '').localeCompare(a.batch_date ?? '') || (b.created_at ?? '').localeCompare(a.created_at ?? ''))
    .slice(0, limite)
    .map((b) => {
      const nome = b.supplement_id ? nomeDoSuplemento.get(b.supplement_id) : undefined;
      return { ...(semEscopo(b) as BatidaFabricacao), supplement: nome !== undefined ? { name: nome } : null };
    });
}

/** Insumos usados por uma batida, com o nome do insumo. */
export async function lerInsumosDaBatidaLocal(escopo: Escopo, batchId: string): Promise<InsumoDaBatidaComNome[]> {
  const [usados, insumos] = await Promise.all([
    lerTabela('supplement_batch_ingredients', escopo),
    lerTabela('supplement_ingredients', escopo),
  ]);
  const nomeDoInsumo = new Map(insumos.map((i) => [i.id, i.name]));
  return usados
    .filter((u) => u.batch_id === batchId)
    .map((u) => {
      const nome = nomeDoInsumo.get(u.ingredient_id);
      return {
        quantity_used: u.quantity_used,
        unit_cost_at_time: u.unit_cost_at_time,
        ingredient: nome !== undefined ? { name: nome } : null,
      };
    });
}

/** Nomes dos insumos pelo id (os que existem no aparelho). */
export async function lerNomesDosInsumosLocais(escopo: Escopo, ids: string[]): Promise<Map<string, string>> {
  const procurados = new Set(ids);
  const nomes = new Map<string, string>();
  for (const i of await lerTabela('supplement_ingredients', escopo)) {
    if (procurados.has(i.id)) nomes.set(i.id, i.name);
  }
  return nomes;
}
