/**
 * Banco local do app (IndexedDB via Dexie).
 *
 * É a fonte de leitura das telas de campo. Não tem prazo de validade: o dado
 * vale até chegar outro pacote, e as telas mostram "dados de X atrás".
 *
 * Isolamento: toda linha carrega `escopo` (`<farmId>:<userId>`), e a chave
 * primária é `[escopo+id]`. Dois usuários (ou duas fazendas) no mesmo aparelho
 * nunca leem a linha um do outro, e trocar o pacote de um escopo não toca nos
 * outros.
 *
 * Efeito otimista: a outbox grava direto nas linhas (ex.: `lots.animal_count`)
 * e marca `_pendentes: string[]` com os ids dos itens ainda não enviados.
 *
 * Esquema versionado: NUNCA altere uma versão já publicada. Para mudar índices
 * ou tabelas, acrescente `db.version(N + 1)` com `.upgrade()` quando houver
 * dado a converter. Assim a atualização do app não perde o que o peão tem no
 * aparelho (inclusive a outbox com registros ainda não enviados).
 *
 * Donos: o esquema e o pacote de campo são da frente "banco local". A tabela
 * `outbox` (e `outbox_meta`) é da frente "outbox".
 */
import Dexie, { type Table } from 'dexie';
import type {
  BirthDetail,
  BirthRecord,
  ConfinementData,
  DeathRecord,
  DistributionLog,
  Farm,
  Lot,
  Pasture,
  PastureDisponivel,
  Profile,
  ReplacementData,
  Retiro,
  Supplement,
  Breed,
  Transferencia,
} from '@/types';
import type { EntradaPlanejada, SistemaTerminacao } from '@/features/plano-tatico/types';

export const NOME_BANCO_LOCAL = 'sal-campo';

/** Versão do formato do pacote (`pacote_de_campo`). O app recusa pacote de versão desconhecida. */
export const VERSAO_PACOTE = 1;

/** `<farmId>:<userId>` */
export type Escopo = string;

export function escopoDe(farmId: string, userId: string): Escopo {
  if (!farmId || !userId) throw new Error('escopoDe: farmId e userId são obrigatórios');
  return `${farmId}:${userId}`;
}

type ComEscopo<T> = T & { escopo: Escopo };

// ─── Linhas (o que o servidor manda + `escopo`) ─────────────────────────────

export type LinhaFarm = ComEscopo<Farm>;
export type LinhaLot = ComEscopo<Lot>;
export type LinhaPasture = ComEscopo<Pasture>;
export type LinhaRetiro = ComEscopo<Retiro>;
export type LinhaSupplement = ComEscopo<Supplement>;
export type LinhaBreed = ComEscopo<Breed>;
export type LinhaProfile = ComEscopo<Pick<Profile, 'id' | 'farm_id' | 'role' | 'full_name' | 'created_at'>>;
export type LinhaRetiroCapataz = ComEscopo<{ id: string; profile_id: string; retiro_id: string; created_at?: string }>;
export type LinhaDistribuicao = ComEscopo<DistributionLog>;
/** Morte sem o join `lots` (as telas juntam com a tabela `lots` local). */
export type LinhaMorte = ComEscopo<Omit<DeathRecord, 'lots'>>;
/** Nascimento com `details` (birth_details) embutido. */
export type LinhaNascimento = ComEscopo<BirthRecord & { details: BirthDetail[] }>;
export type LinhaTransferencia = ComEscopo<Transferencia>;
/** Resultado de `listar_pastures_disponiveis` (pastos de destino da transferência). */
export type LinhaPastoDisponivel = ComEscopo<PastureDisponivel>;
export type LinhaAvaliacaoPasto = ComEscopo<{
  id: string;
  farm_id: string;
  pasture_id: string;
  month: number;
  year: number;
  [coluna: string]: unknown;
}>;
export type LinhaConfinamento = ComEscopo<ConfinementData>;
export type LinhaReposicao = ComEscopo<ReplacementData>;

// Fabricação e estoque (migration 0041; esquema local v2)

/** Insumo (`supplement_ingredients`). Estoque e mínimo em kg; custo em R$/ton. */
export interface InsumoEstoque {
  id: string;
  farm_id: string;
  name: string;
  unit: string;
  unit_cost: number;
  current_stock: number;
  min_stock: number;
  created_at?: string;
  updated_at?: string;
}
/** Linha da fórmula de um suplemento (`supplement_formulas`). */
export interface FormulaSuplemento {
  id: string;
  supplement_id: string;
  ingredient_id: string;
  grams_per_head_day: number;
  inclusion_pct: number | null;
  created_at?: string;
}
/** Batida de fabricação (`supplement_batches`). */
export interface BatidaFabricacao {
  id: string;
  farm_id: string;
  supplement_id: string | null;
  batch_name: string | null;
  batch_date: string;
  total_cost: number | null;
  bags_produced: number | null;
  bag_weight_kg: number | null;
  notes: string | null;
  created_by: string | null;
  created_at?: string;
  idempotency_key?: string | null;
}
/** Insumo consumido por uma batida (`supplement_batch_ingredients`). */
export interface InsumoDaBatida {
  id: string;
  batch_id: string;
  ingredient_id: string;
  quantity_used: number;
  unit_cost_at_time: number | null;
  created_at?: string;
}
/** Movimento de estoque (`estoque_movimentos`, 0039). `quantidade` tem sinal. */
export interface MovimentoEstoque {
  id: string;
  farm_id: string;
  ingredient_id: string;
  tipo: 'entrada' | 'ajuste' | 'batida' | 'estorno';
  quantidade: number;
  saldo_apos: number;
  observacao: string | null;
  batch_id: string | null;
  created_by: string | null;
  created_at: string;
}
export type LinhaInsumo = ComEscopo<InsumoEstoque>;
export type LinhaFormula = ComEscopo<FormulaSuplemento>;
export type LinhaBatida = ComEscopo<BatidaFabricacao>;
export type LinhaInsumoDaBatida = ComEscopo<InsumoDaBatida>;
export type LinhaMovimentoEstoque = ComEscopo<MovimentoEstoque>;

// Plano tático (migration 20261127120000_plano_tatico; esquema local v3)

export type LinhaSistemaTerminacao = ComEscopo<SistemaTerminacao>;
export type LinhaEntradaPlanejada = ComEscopo<EntradaPlanejada>;

/** Perfil do dono do escopo, como o servidor o viu no momento do pacote. */
export interface PerfilDoPacote {
  id: string;
  farm_id: string;
  role: Profile['role'];
  full_name: string | null;
  retiro_ids: string[];
}

export interface MetaEscopo {
  escopo: Escopo;
  farmId: string;
  userId: string;
  /** Quando o pacote foi gravado neste aparelho (ms desde epoch). */
  ultimoPacoteEm: number;
  /** `gerado_em` do servidor (ISO). */
  geradoNoServidorEm: string;
  versaoPacote: number;
  perfil: PerfilDoPacote;
  /** Linhas gravadas por conjunto no último pacote. */
  contagens: Partial<Record<TabelaDoPacote, number>>;
  /** Início das janelas de histórico (ISO), por conjunto. */
  janelas: Record<string, string>;
  /**
   * De onde veio o pacote: `servidor` (RPC `pacote_de_campo`) ou
   * `cache-antigo` (montado do cache do CacheEngine na migração). Ausente = servidor.
   */
  origem?: 'servidor' | 'cache-antigo';
}

/**
 * Item da outbox como fica guardado. A frente "outbox" é a dona do formato
 * completo (`ItemOutbox` em `src/lib/outbox/tipos.ts`); aqui só vai o mínimo
 * que os índices usam. Mudanças de índice: pedir à frente "banco local" uma
 * nova versão do esquema.
 */
export interface ItemOutboxArmazenado {
  /** uuid; também é a chave de idempotência no servidor. */
  id: string;
  /** Ordem global de envio (única). */
  seq: number;
  tipo: string;
  estado: 'pendente' | 'enviando' | 'falhou';
  criadoEm: number;
  farmId?: string;
  usuarioId?: string;
  [campo: string]: unknown;
}

export interface LinhaKv {
  chave: string;
  valor: unknown;
}

// ─── Banco ──────────────────────────────────────────────────────────────────

export class BancoLocal extends Dexie {
  meta!: Table<MetaEscopo, Escopo>;
  farms!: Table<LinhaFarm, [Escopo, string]>;
  lots!: Table<LinhaLot, [Escopo, string]>;
  pastures!: Table<LinhaPasture, [Escopo, string]>;
  retiros!: Table<LinhaRetiro, [Escopo, string]>;
  supplements!: Table<LinhaSupplement, [Escopo, string]>;
  breeds!: Table<LinhaBreed, [Escopo, string]>;
  profiles!: Table<LinhaProfile, [Escopo, string]>;
  retiro_capatazes!: Table<LinhaRetiroCapataz, [Escopo, string]>;
  distribuicoes!: Table<LinhaDistribuicao, [Escopo, string]>;
  mortes!: Table<LinhaMorte, [Escopo, string]>;
  nascimentos!: Table<LinhaNascimento, [Escopo, string]>;
  transferencias!: Table<LinhaTransferencia, [Escopo, string]>;
  pastos_disponiveis!: Table<LinhaPastoDisponivel, [Escopo, string]>;
  pasture_assessments!: Table<LinhaAvaliacaoPasto, [Escopo, string]>;
  confinement_data!: Table<LinhaConfinamento, [Escopo, string]>;
  replacement_data!: Table<LinhaReposicao, [Escopo, string]>;
  supplement_ingredients!: Table<LinhaInsumo, [Escopo, string]>;
  supplement_formulas!: Table<LinhaFormula, [Escopo, string]>;
  supplement_batches!: Table<LinhaBatida, [Escopo, string]>;
  supplement_batch_ingredients!: Table<LinhaInsumoDaBatida, [Escopo, string]>;
  estoque_movimentos!: Table<LinhaMovimentoEstoque, [Escopo, string]>;
  sistemas_terminacao!: Table<LinhaSistemaTerminacao, [Escopo, string]>;
  entradas_planejadas!: Table<LinhaEntradaPlanejada, [Escopo, string]>;
  outbox!: Table<ItemOutboxArmazenado, string>;
  outbox_meta!: Table<LinhaKv, string>;
  kv!: Table<LinhaKv, string>;

  constructor(nome = NOME_BANCO_LOCAL) {
    super(nome);

    // v1 — NÃO ALTERAR depois de publicada. Ver cabeçalho.
    this.version(1).stores({
      meta: '&escopo, farmId, userId',
      farms: '[escopo+id], escopo',
      lots: '[escopo+id], escopo, [escopo+pasture_id]',
      pastures: '[escopo+id], escopo, [escopo+retiro_id]',
      retiros: '[escopo+id], escopo',
      supplements: '[escopo+id], escopo',
      breeds: '[escopo+id], escopo',
      profiles: '[escopo+id], escopo',
      retiro_capatazes: '[escopo+id], escopo, [escopo+retiro_id], [escopo+profile_id]',
      distribuicoes: '[escopo+id], escopo, [escopo+lot_id], [escopo+delivery_date]',
      mortes: '[escopo+id], escopo, [escopo+lot_id], [escopo+death_date]',
      nascimentos: '[escopo+id], escopo, [escopo+lot_id], [escopo+birth_date]',
      transferencias: '[escopo+id], escopo, [escopo+created_at]',
      pastos_disponiveis: '[escopo+id], escopo, [escopo+retiro_id]',
      pasture_assessments: '[escopo+id], escopo, [escopo+pasture_id]',
      confinement_data: '[escopo+id], escopo',
      replacement_data: '[escopo+id], escopo',
      outbox: 'id, &seq, estado, tipo, [farmId+usuarioId]',
      outbox_meta: '&chave',
      kv: '&chave',
    });

    // v2 — fabricação e estoque (pacote da migration 0041). Só acrescenta
    // tabelas: o Dexie mantém as da v1 e os dados que já estão no aparelho.
    this.version(2).stores({
      supplement_ingredients: '[escopo+id], escopo',
      supplement_formulas: '[escopo+id], escopo, [escopo+supplement_id]',
      supplement_batches: '[escopo+id], escopo, [escopo+batch_date]',
      supplement_batch_ingredients: '[escopo+id], escopo, [escopo+batch_id]',
      estoque_movimentos: '[escopo+id], escopo, [escopo+ingredient_id], [escopo+created_at]',
    });

    // v3 — Plano tático (pacote da migration do Plano tático). Só acrescenta tabelas,
    // como a v2: as anteriores e os dados do aparelho ficam como estão.
    this.version(3).stores({
      sistemas_terminacao: '[escopo+id], escopo',
      entradas_planejadas: '[escopo+id], escopo, [escopo+sistema_id]',
    });
  }
}

/** Conjuntos que vêm no pacote de campo (mesmo nome da chave no jsonb e da tabela local). */
export const TABELAS_DO_PACOTE = [
  'farms',
  'lots',
  'pastures',
  'retiros',
  'supplements',
  'breeds',
  'profiles',
  'retiro_capatazes',
  'distribuicoes',
  'mortes',
  'nascimentos',
  'transferencias',
  'pastos_disponiveis',
  'pasture_assessments',
  'confinement_data',
  'replacement_data',
  'supplement_ingredients',
  'supplement_formulas',
  'supplement_batches',
  'supplement_batch_ingredients',
  'estoque_movimentos',
  'sistemas_terminacao',
  'entradas_planejadas',
] as const;

export type TabelaDoPacote = (typeof TABELAS_DO_PACOTE)[number];

/**
 * Conjuntos que só vêm no pacote depois de uma migration nova: 0041
 * (fabricação e estoque) e 20261127120000_plano_tatico (Plano tático). Enquanto o servidor não tiver
 * a migration, eles faltam no pacote: o app aceita o pacote assim mesmo e
 * deixa essas tabelas como estão no aparelho (não apaga). Os demais conjuntos
 * continuam obrigatórios.
 */
export const TABELAS_OPCIONAIS_DO_PACOTE: ReadonlySet<TabelaDoPacote> = new Set<TabelaDoPacote>([
  'supplement_ingredients',
  'supplement_formulas',
  'supplement_batches',
  'supplement_batch_ingredients',
  'estoque_movimentos',
  'sistemas_terminacao',
  'entradas_planejadas',
]);

/** Tipo da linha local de um conjunto. */
export type LinhaDe<T extends TabelaDoPacote> = BancoLocal[T] extends Table<infer L, [Escopo, string]> ? L : never;

/** Linha como o servidor manda (sem `escopo`). */
export type LinhaServidor<T extends TabelaDoPacote> = Omit<LinhaDe<T>, 'escopo'>;

let instancia: BancoLocal | null = null;

/** Banco único do app. Em teste, use `trocarBancoLocalParaTeste`. */
export function bancoLocal(): BancoLocal {
  if (!instancia) instancia = new BancoLocal();
  return instancia;
}

/** Só para testes: fecha o banco atual e usa outro (ex.: nome aleatório no fake-indexeddb). */
export function trocarBancoLocalParaTeste(novo: BancoLocal | null): void {
  instancia?.close();
  instancia = novo;
}

// ─── Leitura ────────────────────────────────────────────────────────────────

/** Todas as linhas de um conjunto no escopo (sem ordem garantida). */
export async function lerTabela<T extends TabelaDoPacote>(tabela: T, escopo: Escopo): Promise<LinhaDe<T>[]> {
  const t = bancoLocal()[tabela] as unknown as Table<LinhaDe<T>, [Escopo, string]>;
  return t.where('escopo').equals(escopo).toArray();
}

/** Uma linha pelo id, ou `undefined`. */
export async function lerLinha<T extends TabelaDoPacote>(
  tabela: T,
  escopo: Escopo,
  id: string,
): Promise<LinhaDe<T> | undefined> {
  const t = bancoLocal()[tabela] as unknown as Table<LinhaDe<T>, [Escopo, string]>;
  return t.get([escopo, id]);
}

export async function lerMeta(escopo: Escopo): Promise<MetaEscopo | undefined> {
  return bancoLocal().meta.get(escopo);
}

/** O escopo já recebeu pelo menos um pacote neste aparelho? */
export async function temPacote(escopo: Escopo): Promise<boolean> {
  return (await lerMeta(escopo)) !== undefined;
}

/**
 * Algum pacote já trouxe este conjunto para o escopo? Serve para os conjuntos
 * opcionais (`TABELAS_OPCIONAIS_DO_PACOTE`): vazio porque o servidor ainda não
 * os manda é diferente de vazio porque a fazenda não tem linhas.
 */
export async function pacoteTemConjunto(escopo: Escopo, tabela: TabelaDoPacote): Promise<boolean> {
  const meta = await lerMeta(escopo);
  return meta?.contagens?.[tabela] !== undefined;
}

/** Ordena por `name` como o servidor fazia (`order('name')`), com números em ordem natural. */
export function ordenarPorNome<T extends { name: string }>(linhas: T[]): T[] {
  return [...linhas].sort((a, b) =>
    a.name.localeCompare(b.name, 'pt-BR', { numeric: true, sensitivity: 'base' }),
  );
}

// ─── Gravação do pacote (atômica) ───────────────────────────────────────────

export interface PacoteDeCampo {
  versao: number;
  gerado_em: string;
  farm_id: string;
  user_id: string;
  perfil: PerfilDoPacote;
  janelas?: Record<string, string>;
  /** Cada conjunto de `TABELAS_DO_PACOTE` é um array (pode ser vazio, nunca ausente). */
  [conjunto: string]: unknown;
}

export class PacoteInvalidoError extends Error {
  constructor(motivo: string) {
    super(`Pacote de campo inválido: ${motivo}`);
    this.name = 'PacoteInvalidoError';
  }
}

/**
 * Confere o pacote ANTES de tocar no banco. Qualquer problema lança
 * `PacoteInvalidoError` e nada é apagado.
 */
export function validarPacote(pacote: unknown, esperado: { farmId: string; userId: string }): PacoteDeCampo {
  if (!pacote || typeof pacote !== 'object' || Array.isArray(pacote)) {
    throw new PacoteInvalidoError('resposta vazia ou não é um objeto');
  }
  const p = pacote as PacoteDeCampo;
  if (p.versao !== VERSAO_PACOTE) throw new PacoteInvalidoError(`versão ${String(p.versao)} (esperada ${VERSAO_PACOTE})`);
  if (p.farm_id !== esperado.farmId) throw new PacoteInvalidoError('pacote de outra fazenda');
  if (p.user_id !== esperado.userId) throw new PacoteInvalidoError('pacote de outro usuário');
  if (typeof p.gerado_em !== 'string') throw new PacoteInvalidoError('sem gerado_em');
  if (!p.perfil || typeof p.perfil !== 'object') throw new PacoteInvalidoError('sem perfil');
  for (const tabela of TABELAS_DO_PACOTE) {
    const linhas = p[tabela];
    if (linhas === undefined && TABELAS_OPCIONAIS_DO_PACOTE.has(tabela)) continue;
    if (!Array.isArray(linhas)) throw new PacoteInvalidoError(`conjunto "${tabela}" ausente`);
    for (const linha of linhas) {
      if (!linha || typeof linha !== 'object' || typeof (linha as { id?: unknown }).id !== 'string') {
        throw new PacoteInvalidoError(`linha sem id em "${tabela}"`);
      }
    }
  }
  return p;
}

/**
 * O pacote novo veio vazio onde o aparelho tinha dados recentes (ex.: capataz
 * sem vínculo em nenhum retiro). Gravar apagaria um pacote bom; a troca é
 * recusada e os dados antigos ficam.
 */
export class PacoteSuspeitoError extends Error {
  constructor(motivo: string) {
    super(`Pacote de campo suspeito: ${motivo}`);
    this.name = 'PacoteSuspeitoError';
  }
}

/** Pacote anterior mais velho que isto não protege: aceita o vazio (o dado já está velho). */
export const IDADE_MAXIMA_PACOTE_PROTEGIDO_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias

/** Conjuntos que a RPC filtra por vínculo de retiro: zerar todos de uma vez é sinal de vínculo perdido. */
const CONJUNTOS_DE_CAMPO: readonly TabelaDoPacote[] = ['lots', 'pastures'];

const TABELAS_OBRIGATORIAS = TABELAS_DO_PACOTE.filter((t) => !TABELAS_OPCIONAIS_DO_PACOTE.has(t));

/**
 * `true` quando o pacote gravado não tem nenhuma linha nos conjuntos obrigatórios
 * (nem a fazenda veio): o aparelho conta como sem dados, não como "atualizado".
 * Um pacote real sempre traz ao menos a fazenda.
 */
export function metaSemConteudo(meta: Pick<MetaEscopo, 'contagens'> | undefined): boolean {
  // Meta sem `contagens` (legada) não prova que está vazia
  if (!meta?.contagens) return false;
  return TABELAS_OBRIGATORIAS.every((t) => (meta.contagens[t] ?? 0) === 0);
}

/**
 * Capataz que tinha retiros e agora vem com `retiro_ids` vazio foi desvinculado
 * de todos eles: lotes e pastos zerados são esperados, não suspeitos. Só vale
 * para capataz; admin sem lotes/pastos continua suspeito.
 */
function perdeuTodosOsVinculos(
  antes: Pick<PerfilDoPacote, 'role' | 'retiro_ids'> | undefined,
  depois: Pick<PerfilDoPacote, 'role' | 'retiro_ids'> | undefined,
): boolean {
  if (!antes || !depois) return false;
  if (depois.role !== 'foreman') return false;
  return (antes.retiro_ids?.length ?? 0) > 0 && (depois.retiro_ids?.length ?? 0) === 0;
}

/**
 * Lança `PacoteSuspeitoError` se o pacote novo troca um pacote bom por vazio:
 * a soma das contagens obrigatórias vai de >0 para 0, ou os conjuntos de campo
 * (lotes e pastos) que tinham linhas ficam todos zerados. Aparelho virgem
 * (sem `anterior`) e pacote anterior com mais de 30 dias aceitam qualquer coisa.
 */
function conferirPacoteNaoSuspeito(
  anterior: MetaEscopo | undefined,
  novo: Partial<Record<TabelaDoPacote, number>>,
  agora: number,
  perfilNovo?: Pick<PerfilDoPacote, 'role' | 'retiro_ids'>,
): void {
  if (!anterior) return;
  if (agora - anterior.ultimoPacoteEm >= IDADE_MAXIMA_PACOTE_PROTEGIDO_MS) return;
  const antes = (t: TabelaDoPacote) => anterior.contagens?.[t] ?? 0;
  const depois = (t: TabelaDoPacote) => novo[t] ?? 0;
  const somaAntes = TABELAS_OBRIGATORIAS.reduce((n, t) => n + antes(t), 0);
  const somaDepois = TABELAS_OBRIGATORIAS.reduce((n, t) => n + depois(t), 0);
  if (somaAntes > 0 && somaDepois === 0) {
    throw new PacoteSuspeitoError(`todos os conjuntos vieram vazios (antes: ${somaAntes} linhas)`);
  }
  const campoAntes = CONJUNTOS_DE_CAMPO.reduce((n, t) => n + antes(t), 0);
  const campoDepois = CONJUNTOS_DE_CAMPO.reduce((n, t) => n + depois(t), 0);
  if (campoAntes > 0 && campoDepois === 0 && !perdeuTodosOsVinculos(anterior.perfil, perfilNovo)) {
    throw new PacoteSuspeitoError(`lotes e pastos vieram vazios (antes: ${campoAntes} linhas)`);
  }
}

/**
 * Chamado dentro da transação de troca do pacote, depois de gravar as linhas
 * novas e antes do commit. A frente "outbox" registra aqui a reaplicação dos
 * efeitos otimistas dos itens ainda não enviados (ex.: morte pendente reduz
 * `lots.animal_count`), para o pacote novo não "desfazer" o que o peão fez.
 * Se lançar erro, a transação inteira é desfeita e o pacote antigo fica.
 */
export type ReaplicadorOtimista = (escopo: Escopo, banco: BancoLocal) => Promise<void>;

let reaplicadorOtimista: ReaplicadorOtimista | null = null;

export function definirReaplicadorOtimista(fn: ReaplicadorOtimista | null): void {
  reaplicadorOtimista = fn;
}

export interface OpcoesGravarPacote {
  /** Quando os dados foram obtidos (vira `ultimoPacoteEm`). Padrão: agora. */
  recebidoEm?: number;
  /** De onde veio o pacote. Padrão: `servidor`. */
  origem?: 'servidor' | 'cache-antigo';
}

/**
 * Substitui TODOS os conjuntos do escopo pelo conteúdo do pacote numa única
 * transação Dexie. Se qualquer passo falhar, nada muda (os dados antigos ficam).
 * Exceção: um conjunto de `TABELAS_OPCIONAIS_DO_PACOTE` ausente no pacote não
 * é tocado.
 */
export async function gravarPacote(
  pacoteBruto: unknown,
  esperado: { farmId: string; userId: string },
  opcoes: OpcoesGravarPacote = {},
): Promise<MetaEscopo> {
  const pacote = validarPacote(pacoteBruto, esperado);
  const escopo = escopoDe(esperado.farmId, esperado.userId);
  const db = bancoLocal();

  const contagens: Partial<Record<TabelaDoPacote, number>> = {};
  const meta: MetaEscopo = {
    escopo,
    farmId: esperado.farmId,
    userId: esperado.userId,
    ultimoPacoteEm: opcoes.recebidoEm ?? Date.now(),
    geradoNoServidorEm: pacote.gerado_em,
    versaoPacote: pacote.versao,
    perfil: {
      ...pacote.perfil,
      retiro_ids: Array.isArray(pacote.perfil.retiro_ids) ? pacote.perfil.retiro_ids : [],
    },
    contagens,
    janelas: pacote.janelas ?? {},
    origem: opcoes.origem ?? 'servidor',
  };

  const tabelas = [...TABELAS_DO_PACOTE.map((t) => db[t]), db.meta, db.outbox, db.outbox_meta];
  await db.transaction('rw', tabelas, async () => {
    const anterior = await db.meta.get(escopo);
    // Antes de apagar qualquer coisa: pacote vazio não substitui pacote bom.
    const novasContagens: Partial<Record<TabelaDoPacote, number>> = {};
    for (const tabela of TABELAS_DO_PACOTE) {
      const novas = pacote[tabela];
      if (Array.isArray(novas)) novasContagens[tabela] = novas.length;
      else if (anterior?.contagens?.[tabela] !== undefined) novasContagens[tabela] = anterior.contagens[tabela];
    }
    conferirPacoteNaoSuspeito(anterior, novasContagens, Date.now(), meta.perfil);
    for (const tabela of TABELAS_DO_PACOTE) {
      // Conjunto opcional ausente (servidor sem a 0041): fica como está no
      // aparelho, e a contagem anterior (se havia) continua valendo.
      if (pacote[tabela] === undefined) {
        const antes = anterior?.contagens?.[tabela];
        if (antes !== undefined) contagens[tabela] = antes;
        continue;
      }
      const linhas = (pacote[tabela] as Record<string, unknown>[]).map((l) => ({ ...l, escopo }));
      const t = db[tabela] as unknown as Table<Record<string, unknown>, [Escopo, string]>;
      await t.where('escopo').equals(escopo).delete();
      await t.bulkPut(linhas);
      contagens[tabela] = linhas.length;
    }
    await db.meta.put(meta);
    if (reaplicadorOtimista) await reaplicadorOtimista(escopo, db);
  });

  return meta;
}

/** Apaga os dados de um escopo (não mexe na outbox). */
export async function apagarEscopo(escopo: Escopo): Promise<void> {
  const db = bancoLocal();
  const tabelas = [...TABELAS_DO_PACOTE.map((t) => db[t]), db.meta];
  await db.transaction('rw', tabelas, async () => {
    for (const tabela of TABELAS_DO_PACOTE) {
      await (db[tabela] as unknown as Table<unknown, [Escopo, string]>).where('escopo').equals(escopo).delete();
    }
    await db.meta.delete(escopo);
  });
}

// ─── Pendências (preenchido pela frente "outbox") ───────────────────────────

export interface ResumoPendenciasLocal {
  /** Ainda tentando enviar (pendente + enviando). */
  aguardando: number;
  /** Falharam de vez e precisam de ação do usuário. */
  comProblema: number;
}

let contadorDePendencias: ((escopo: Escopo) => Promise<ResumoPendenciasLocal>) | null = null;

/** A frente "outbox" registra aqui a contagem real (`contarPendencias` dela). */
export function definirContadorDePendencias(
  fn: ((escopo: Escopo) => Promise<ResumoPendenciasLocal>) | null,
): void {
  contadorDePendencias = fn;
}

/**
 * Registros feitos no aparelho e ainda não enviados. Enquanto a outbox não
 * registrar o contador, conta direto na tabela `outbox` do escopo.
 */
export async function contarPendencias(escopo: Escopo): Promise<ResumoPendenciasLocal> {
  if (contadorDePendencias) return contadorDePendencias(escopo);
  const [farmId, usuarioId] = escopo.split(':');
  const itens = await bancoLocal().outbox.where('[farmId+usuarioId]').equals([farmId, usuarioId]).toArray();
  return {
    aguardando: itens.filter((i) => i.estado !== 'falhou').length,
    comProblema: itens.filter((i) => i.estado === 'falhou').length,
  };
}
