/**
 * Executores da outbox para SUPLEMENTOS (cadastro/exclusão), BATIDAS de
 * fabricação, CONFINAMENTO e REPOSIÇÃO.
 *
 * Substituíram os envios antigos de batidas, confinamento, reposição e da fila
 * genérica (o que ainda estiver nelas é trazido por `migracao/`).
 *
 * Idempotência:
 * - suplemento (criar): insert com o id gerado no cliente; 23505 = já existia → sucesso.
 * - batida: `criar_batida` recebe `idempotency_key = item.id`; reenvio devolve
 *   `IDEMPOTENT` (success: true). Efeito otimista: baixa o estoque dos
 *   insumos no banco local (`efeitosDaBatida`).
 * - confinamento/reposição (salvar): upsert pelo `id` do registro (gerado no
 *   cliente ao criar). Editar atualiza o MESMO id e nunca sobrescreve outro
 *   período (regra de `src/lib/registrosMensais.ts`); reenviar grava os mesmos
 *   valores na mesma linha. 23505 = o período de destino já tem OUTRO
 *   lançamento → `PERIODO_OCUPADO` (permanente, vai para Pendências).
 *   Itens antigos migrados sem `id` caem no upsert pela chave do período.
 * - exclusões: `delete ... eq('id')` — apagar de novo não muda nada.
 *
 * Entrada e ajuste de estoque (`registrar_entrada_estoque`, `ajustar_estoque`) e o
 * cadastro de insumo continuam exigindo internet (não há fila para eles).
 */
import { supabase } from '@/lib/supabase';
import { PeriodoOcupadoError, ehViolacaoDeUnicidade, type EntidadeMensal } from '@/lib/registrosMensais';
import { ErroPermanente, ErroSemSessao, ErroTemporario } from '../erros';
import { ehDuplicidadeDeChavePrimaria, ehDuplicidadeDeIdempotencia, erroDaResposta } from '../erroDaResposta';
import type { EfeitoOtimista, Executor, ItemOutbox } from '../tipos';

// ─── Tipos dos payloads ────────────────────────────────────────────────────

export type PayloadSuplemento =
  | {
      acao: 'criar';
      /** id do suplemento, gerado no cliente (também é o id do item da outbox). */
      id: string;
      farm_id: string;
      name: string;
      consumption_g_day: number;
    }
  | {
      acao: 'excluir';
      /** id do suplemento a excluir. */
      id: string;
      /** Só para a tela de Pendências. */
      nome?: string;
    };

export interface IngredienteBatida {
  ingredient_id: string;
  /** Quantidade em kg (a mesma unidade do estoque). */
  quantity_used: number;
  unit_cost_at_time: number;
}

/** Dados da batida, no formato de `criar_batida(p_dados)` (sem a idempotency_key). */
export interface PayloadBatida {
  /** Fazenda do usuário logado (o servidor recusa outra). */
  farm_id: string;
  supplement_id: string;
  batch_name: string;
  batch_date: string;
  total_cost: number;
  bags_produced: number;
  bag_weight_kg: number;
  notes: string | null;
  /** Id do usuário logado (o servidor recusa outro). */
  created_by: string;
  ingredients: IngredienteBatida[];
}

/** Linha de `confinement_data` / `replacement_data`. `id` falta só em itens antigos migrados. */
export type DadosPeriodo = {
  id?: string;
  farm_id: string;
  retiro_id: string;
  year: number;
  month: number;
  num_animals: number;
} & Record<string, unknown>;

export type PayloadPeriodo =
  | { acao: 'salvar'; dados: DadosPeriodo }
  | {
      acao: 'excluir';
      /** id da linha no servidor. */
      id: string;
      /** Só para a tela de Pendências ("07/2026"). */
      rotulo?: string;
    };

export type PayloadConfinamento = PayloadPeriodo;
export type PayloadReposicao = PayloadPeriodo;

// ─── Respostas e erros ─────────────────────────────────────────────────────

interface RespostaRpc {
  success?: boolean;
  code?: string;
  message?: string;
  [extra: string]: unknown;
}

interface ErroSupabase {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

/**
 * Traduz a resposta `{ success, code, message }` de uma RPC.
 * NAO_AUTENTICADO → sem sessão; CONFLITO_TENTE_NOVAMENTE → temporário;
 * qualquer outro `code` com success:false → permanente com a mensagem do servidor.
 */
export function tratarRespostaRpc(data: unknown, mensagemPadrao: string): void {
  if (!data || typeof data !== 'object') {
    // Sem corpo: falha de comunicação, não recusa.
    throw new ErroTemporario('Resposta vazia do servidor.');
  }
  const r = data as RespostaRpc;
  if (r.success) return;
  const mensagem = r.message || mensagemPadrao;
  if (r.code === 'NAO_AUTENTICADO') throw new ErroSemSessao(mensagem);
  if (r.code === 'CONFLITO_TENTE_NOVAMENTE') throw new ErroTemporario(mensagem, r.code);
  throw new ErroPermanente(mensagem, r.code);
}

/** PostgREST: JWT ausente/expirado/inválido → esperar nova sessão. */
const CODIGOS_JWT = new Set(['PGRST301', 'PGRST302', 'PGRST303']);

/** Erro de transporte da RPC: JWT vira sem-sessão; o resto o núcleo classifica. */
function lancarErroDeRpc(error: ErroSupabase, status?: number): never {
  if (error.code && CODIGOS_JWT.has(error.code)) {
    throw new ErroSemSessao(error.message || undefined, error.code);
  }
  throw erroDaResposta(error, status);
}

/** Códigos do Postgres que reenviar não resolve. */
const MENSAGENS_PERMANENTES: Record<string, string> = {
  '23502': 'Faltam dados obrigatórios no registro.',
  '23514': 'O servidor recusou um valor fora do permitido.',
  '22P02': 'Há um valor inválido no registro.',
  '22003': 'Há um número grande demais no registro.',
  '42501': 'Sem permissão para gravar este registro.',
  PGRST204: 'O registro tem um campo que o servidor não conhece.',
};

/**
 * Traduz o erro de uma escrita direta em tabela. Erros de negócio viram
 * `ErroPermanente`; o resto (rede, 5xx, JWT expirado…) segue cru para o núcleo
 * classificar (`classificarErroDeSync`).
 */
function lancarErroDeTabela(error: ErroSupabase, mensagem23503: string, status?: number): never {
  const codigo = error.code;
  if (codigo && CODIGOS_JWT.has(codigo)) throw new ErroSemSessao(error.message || undefined, codigo);
  if (codigo === '23503') throw new ErroPermanente(mensagem23503, codigo);
  if (codigo && MENSAGENS_PERMANENTES[codigo]) {
    throw new ErroPermanente(MENSAGENS_PERMANENTES[codigo], codigo);
  }
  throw erroDaResposta(error, status);
}

// ─── Helpers de texto ──────────────────────────────────────────────────────

function kg(valor: number): string {
  return `${Number(valor || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;
}

function dataBr(iso: string | undefined): string {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

function periodo(dados: { month?: unknown; year?: unknown }): string {
  return `${String(dados.month ?? '?').padStart(2, '0')}/${dados.year ?? '?'}`;
}

function animais(n: unknown): string {
  const v = Number(n) || 0;
  return `${v.toLocaleString('pt-BR')} ${v === 1 ? 'animal' : 'animais'}`;
}

// ─── Suplemento ────────────────────────────────────────────────────────────

export function validarSuplemento(p: PayloadSuplemento): string | null {
  if (!p || !p.id) return 'Suplemento sem identificador.';
  if (p.acao === 'excluir') return null;
  if (p.acao !== 'criar') return 'Operação desconhecida.';
  if (!p.farm_id) return 'Fazenda não identificada.';
  if (!p.name || !p.name.trim()) return 'Informe o nome do suplemento.';
  if (!Number.isFinite(p.consumption_g_day) || p.consumption_g_day < 0) {
    return 'O consumo (g/dia) precisa ser um número maior ou igual a zero.';
  }
  return null;
}

const executorSuplemento: Executor<PayloadSuplemento> = {
  tipo: 'suplemento',
  rotulo: 'Suplemento',
  descrever(p) {
    return p.acao === 'criar' ? `Cadastro: ${p.name}` : `Exclusão: ${p.nome || 'suplemento'}`;
  },
  entidadesCriadas(p) {
    return p.acao === 'criar' ? [p.id] : [];
  },
  entidadesUsadas(p) {
    return p.acao === 'excluir' ? [p.id] : [];
  },
  validarCorrecao: validarSuplemento,
  async executar(p) {
    if (p.acao === 'criar') {
      const { error, status } = await supabase.from('supplements').insert({
        id: p.id,
        farm_id: p.farm_id,
        name: p.name.trim(),
        consumption_g_day: p.consumption_g_day,
      });
      if (!error) return;
      // 23505 da PK (supplements_pkey / Key (id)) = este id já subiu. Outra
      // restrição única segue como erro (permanente via classificação).
      if (ehDuplicidadeDeChavePrimaria(error)) return;
      lancarErroDeTabela(error, 'A fazenda deste suplemento não existe mais.', status);
    }

    if (p.acao === 'excluir') {
      const { error, status } = await supabase.from('supplements').delete().eq('id', p.id);
      if (!error) return; // 0 linhas = já excluído antes: sucesso.
      lancarErroDeTabela(
        error,
        'Este suplemento está em uso (lotes, fórmulas ou batidas) e não pode ser excluído.',
        status,
      );
    }

    throw new ErroPermanente('Operação de suplemento desconhecida.');
  },
};

// ─── Batida ────────────────────────────────────────────────────────────────

/** Mesmas regras que a tela e o servidor (`criar_batida`) aplicam. */
export function validarBatida(p: PayloadBatida): string | null {
  if (!p) return 'Batida sem dados.';
  if (!p.farm_id) return 'Fazenda não identificada.';
  if (!p.supplement_id) return 'Escolha o suplemento.';
  if (!p.created_by) return 'Usuário não identificado.';
  if (!Array.isArray(p.ingredients) || p.ingredients.length === 0) {
    return 'Informe ao menos 1 ingrediente.';
  }
  if (p.ingredients.some((i) => !i.ingredient_id)) return 'Há ingrediente sem identificação.';
  if (p.ingredients.some((i) => !Number.isFinite(i.quantity_used) || i.quantity_used <= 0)) {
    return 'Cada ingrediente precisa de uma quantidade maior que zero.';
  }
  if (p.ingredients.some((i) => !Number.isFinite(i.unit_cost_at_time) || i.unit_cost_at_time < 0)) {
    return 'O custo dos ingredientes não pode ser negativo.';
  }
  if (!Number.isFinite(p.bags_produced) || p.bags_produced < 0) return 'Quantidade de sacos inválida.';
  if (!Number.isFinite(p.bag_weight_kg) || p.bag_weight_kg <= 0) return 'O peso do saco precisa ser maior que zero.';
  return null;
}

/** Monta o `p_dados` de `criar_batida` com a chave de idempotência do item. */
export function montarDadosBatida(p: PayloadBatida, idempotencyKey: string) {
  return {
    farm_id: p.farm_id,
    supplement_id: p.supplement_id,
    batch_name: p.batch_name,
    batch_date: p.batch_date,
    total_cost: p.total_cost,
    bags_produced: p.bags_produced,
    bag_weight_kg: p.bag_weight_kg,
    notes: p.notes,
    created_by: p.created_by,
    idempotency_key: idempotencyKey,
    ingredients: p.ingredients.map((i) => ({
      ingredient_id: i.ingredient_id,
      quantity_used: i.quantity_used,
      unit_cost_at_time: i.unit_cost_at_time,
    })),
  };
}

/**
 * Baixa otimista do estoque: o que `criar_batida` vai descontar de
 * `supplement_ingredients.current_stock` (kg), já somando ingredientes
 * repetidos como o servidor faz. Um efeito por insumo: a marca `_pendentes`
 * da linha é por item da outbox, então dois efeitos no mesmo insumo virariam um.
 */
export function efeitosDaBatida(p: PayloadBatida): EfeitoOtimista[] {
  const porInsumo = new Map<string, number>();
  for (const ing of p?.ingredients ?? []) {
    const kg = Number(ing.quantity_used);
    if (!ing.ingredient_id || !Number.isFinite(kg) || kg <= 0) continue;
    porInsumo.set(ing.ingredient_id, (porInsumo.get(ing.ingredient_id) ?? 0) + kg);
  }
  return [...porInsumo].map(([insumoId, kg]) => ({ tipo: 'estoque_insumo', insumoId, deltaKg: -kg }));
}

const executorBatida: Executor<PayloadBatida> = {
  tipo: 'batida',
  rotulo: 'Batida',
  descrever(p) {
    const total = (p.ingredients || []).reduce((s, i) => s + (Number(i.quantity_used) || 0), 0);
    return [p.batch_name || 'Batida', kg(total), dataBr(p.batch_date)].filter(Boolean).join(' · ');
  },
  // Suplemento cadastrado offline precisa subir antes da batida.
  entidadesUsadas(p) {
    return p.supplement_id ? [p.supplement_id] : [];
  },
  validarCorrecao: validarBatida,
  efeitos: efeitosDaBatida,
  async executar(p, item: ItemOutbox<PayloadBatida>) {
    const { data, error, status } = await supabase.rpc('criar_batida', {
      p_dados: montarDadosBatida(p, item.id),
    });
    // 23505 da idempotency_key = a batida já foi criada por um envio anterior.
    if (error && ehDuplicidadeDeIdempotencia(error)) return;
    if (error) lancarErroDeRpc(error, status);
    // ESTOQUE_INSUFICIENTE, DADOS_INVALIDOS, PERMISSAO_NEGADA… → Pendências com problema.
    tratarRespostaRpc(data, 'O servidor recusou a batida.');
  },
};

// ─── Confinamento e reposição ──────────────────────────────────────────────

const COLUNAS_CONFINAMENTO = [
  'id', 'farm_id', 'retiro_id', 'year', 'month', 'num_animals',
  'avg_entry_weight_kg', 'avg_entry_weight_arroba', 'entry_price_arroba', 'acquisition_cost',
  'avg_consumption_days', 'exit_weight_kg', 'exit_weight_arroba', 'carcass_weight_kg',
  'carcass_weight', 'carcass_yield_percentage', 'carcass_yield_pct', 'gmd', 'gdc',
  'ms_consumption_percentage', 'ms_consumption_pct', 'feed_conversion', 'feed_efficiency',
  'nutrition_cost', 'operational_cost', 'daily_cost', 'total_avg_cost',
  'avg_sale_price_arroba', 'avg_sale_price_head', 'cost_arroba_produced', 'profit',
] as const;

const COLUNAS_REPOSICAO = [
  'id', 'farm_id', 'retiro_id', 'year', 'month', 'num_animals',
  'avg_price_arroba', 'avg_weight_kg', 'price_per_kg', 'freight_cost', 'commission_cost',
] as const;

/** Só as colunas conhecidas da tabela (created_at e lixo do formulário ficam de fora). */
export function filtrarColunas(dados: Record<string, unknown>, colunas: readonly string[]) {
  const linha: Record<string, unknown> = {};
  for (const c of colunas) {
    if (c in dados && dados[c] !== undefined) linha[c] = dados[c];
  }
  return linha;
}

export function validarPeriodo(p: PayloadPeriodo, anoMinimo: number): string | null {
  if (!p) return 'Registro sem dados.';
  if (p.acao === 'excluir') return p.id ? null : 'Registro sem identificador.';
  if (p.acao !== 'salvar' || !p.dados) return 'Operação desconhecida.';
  const d = p.dados;
  if (!d.farm_id) return 'Fazenda não identificada.';
  if (!d.retiro_id) return 'Escolha o retiro.';
  if (!Number.isInteger(d.year) || d.year < anoMinimo || d.year > 2100) return 'Ano inválido.';
  if (!Number.isInteger(d.month) || d.month < 1 || d.month > 12) return 'Mês inválido.';
  if (!Number.isFinite(d.num_animals) || d.num_animals <= 0) return 'A quantidade de animais precisa ser maior que zero.';
  if (d.num_animals > 100000) return 'A quantidade de animais passa do limite (100.000).';
  return null;
}

function criarExecutorPeriodo(cfg: {
  tipo: 'confinamento' | 'reposicao';
  rotulo: string;
  tabela: 'confinement_data' | 'replacement_data';
  entidade: EntidadeMensal;
  colunas: readonly string[];
  anoMinimo: number;
}): Executor<PayloadPeriodo> {
  return {
    tipo: cfg.tipo,
    rotulo: cfg.rotulo,
    descrever(p) {
      if (p.acao === 'excluir') return `Exclusão${p.rotulo ? `: ${p.rotulo}` : ''}`;
      return `${periodo(p.dados)} · ${animais(p.dados.num_animals)}`;
    },
    validarCorrecao: (p) => validarPeriodo(p, cfg.anoMinimo),
    async executar(p) {
      if (p.acao === 'salvar') {
        const linha = filtrarColunas(p.dados, cfg.colunas);
        const { error, status } = await supabase
          .from(cfg.tabela)
          .upsert(linha, { onConflict: linha.id ? 'id' : 'farm_id,retiro_id,year,month' });
        if (!error) return;
        if (ehViolacaoDeUnicidade(error)) {
          throw new ErroPermanente(
            new PeriodoOcupadoError(cfg.entidade, Number(p.dados.month), Number(p.dados.year)).message,
            'PERIODO_OCUPADO',
          );
        }
        lancarErroDeTabela(error, 'O retiro ou a fazenda deste lançamento não existe mais.', status);
      }
      if (p.acao === 'excluir') {
        const { error, status } = await supabase.from(cfg.tabela).delete().eq('id', p.id);
        if (!error) return; // 0 linhas = já excluído antes: sucesso.
        lancarErroDeTabela(error, 'Este lançamento não pode ser excluído.', status);
      }
      throw new ErroPermanente('Operação desconhecida.');
    },
  };
}

const executorConfinamento = criarExecutorPeriodo({
  tipo: 'confinamento',
  rotulo: 'Confinamento',
  tabela: 'confinement_data',
  entidade: 'confinement',
  colunas: COLUNAS_CONFINAMENTO,
  anoMinimo: 1900,
});

const executorReposicao = criarExecutorPeriodo({
  tipo: 'reposicao',
  rotulo: 'Reposição',
  tabela: 'replacement_data',
  entidade: 'replacement',
  colunas: COLUNAS_REPOSICAO,
  anoMinimo: 2000,
});

export const executoresSuplementosConfinamentoReposicao: Executor[] = [
  executorSuplemento,
  executorBatida,
  executorConfinamento,
  executorReposicao,
];
