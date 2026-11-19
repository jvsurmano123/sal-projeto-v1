/**
 * Outbox única de escrita offline — CONTRATO.
 *
 * Todo lançamento que precisa chegar ao servidor (abastecimento, transferência,
 * morte, nascimento, lote, suplemento, batida, confinamento, reposição) vira um
 * `ItemOutbox`, gravado no aparelho ANTES de qualquer tentativa de envio.
 *
 * Regras:
 * - `id` é a chave de idempotência: o mesmo `id` vai para a RPC/insert
 *   (`idempotency_key`, `p_transferencia_id`, id gerado no cliente), então
 *   reenviar nunca duplica.
 * - `seq` é a ordem global. O processador envia em FIFO estrito por `seq`:
 *   um item temporariamente em espera (backoff) SEGURA os seguintes.
 * - Falha permanente (`estado: 'falhou'`) NUNCA some: vai para "Pendências com
 *   problema" e bloqueia só os itens que dependem dela (`dependeDe`, direta ou
 *   indiretamente). Os demais seguem.
 *
 * Este arquivo é só tipos. Mudanças aqui afetam o núcleo, os executores e a UI.
 */

/** Tipos de operação conhecidos. Cada um tem exatamente um executor. */
export const TIPOS_OPERACAO = [
  'abastecimento',
  'transferencia',
  'morte',
  'nascimento',
  'nascimento_reverter',
  'lote_criar',
  'lote_editar',
  'lote_ajustar_quantidade',
  'lote_excluir',
  'suplemento',
  'batida',
  'confinamento',
  'reposicao',
] as const;

/**
 * Tipo de operação. Aceita string para não travar a evolução (ex.: um tipo novo
 * de insumo); o processador recusa como permanente um tipo sem executor.
 */
export type TipoOperacao = (typeof TIPOS_OPERACAO)[number] | (string & {});

export type EstadoItem = 'pendente' | 'enviando' | 'falhou';

/** Mesma classificação de `classificarErroDeSync`. */
export type ClasseDeErro = 'sem-sessao' | 'sem-rede' | 'permanente' | 'temporario';

export interface ErroDoItem {
  classe: ClasseDeErro;
  /** Frase curta em pt-BR, pronta para a tela de Pendências. */
  mensagem: string;
  /** Código da RPC (`QUANTIDADE_INSUFICIENTE`), do Postgres (`23503`) ou HTTP. */
  codigo?: string;
  /** Mensagem original, para suporte/exportação. */
  detalhe?: string;
  /** Epoch ms do aparelho. */
  em: number;
}

export interface ItemOutbox<P = unknown> {
  /** uuid. É também a chave de idempotência enviada ao servidor. */
  id: string;
  /** Ordem global, crescente e única (contador persistido). */
  seq: number;
  tipo: TipoOperacao;
  payload: P;
  /** ids de outros itens da outbox que precisam ser enviados antes (explícitas + automáticas). */
  dependeDe?: string[];
  /**
   * Subconjunto de `dependeDe` que o CHAMADOR pediu (`OpcoesEnfileirar.dependeDe`).
   * Permite recalcular só as automáticas (por `cria`/`usa`) em `corrigir`. Ausente
   * em itens antigos: veja a heurística em `dependeDeAoCorrigir` (processador).
   */
  dependeDeExplicito?: string[];
  estado: EstadoItem;
  /** Só conta erros `temporario` (sem-rede e sem-sessão não contam). */
  tentativas: number;
  /** Epoch ms. O item não é enviado antes disso. 0 = imediatamente. */
  proximaTentativa: number;
  /** Último erro (em backoff ou falha permanente). */
  erro?: ErroDoItem;
  /** Epoch ms do aparelho na hora do lançamento. */
  criadoEm: number;
  /** Quem lançou (auth.uid() da hora do lançamento). */
  usuarioId?: string;
  farmId?: string;
  /**
   * Entidades que esta operação CRIA (ex.: id do lote criado offline).
   * Preenchido pelo núcleo a partir de `Executor.entidadesCriadas`.
   */
  cria?: string[];
  /**
   * Entidades que esta operação USA (ex.: `lot_id` da morte).
   * Preenchido pelo núcleo a partir de `Executor.entidadesUsadas`; serve para
   * a dependência automática: se um item pendente cria a entidade, este passa
   * a depender dele.
   */
  usa?: string[];
}

/** Item como a UI enxerga (com dados derivados). */
export interface ItemOutboxVisivel<P = unknown> extends ItemOutbox<P> {
  /** Rótulo do tipo ("Morte", "Transferência"). */
  rotulo: string;
  /** Descrição curta do lançamento ("3 animais · Lote Recria"). */
  descricao: string;
  /** Se está bloqueado por uma dependência que falhou, o id dela. */
  bloqueadoPor?: string;
  /** O executor aceita "Corrigir" (tem `validarCorrecao`). */
  editavel: boolean;
}

export interface ResumoPendencias {
  /** Itens ainda tentando (pendente + enviando), incluindo bloqueados. */
  aguardando: number;
  /** Itens em `falhou` (precisam de ação do usuário). */
  comProblema: number;
  /** aguardando + comProblema. */
  total: number;
  /** Dos aguardando, quantos estão travados por dependência que falhou. */
  bloqueados: number;
  /** criadoEm do item mais antigo ainda não enviado, se houver. */
  maisAntigoEm?: number;
  /** Dos aguardando, quantos estão sendo enviados neste instante (`enviando`). */
  emEnvio?: number;
}

// ─── Efeito otimista ───────────────────────────────────────────────────────

/**
 * Efeito local de uma operação, aplicado no aparelho logo ao lançar, para que
 * as telas e as validações já enxerguem o resultado (ex.: depois de uma morte
 * offline o lote já mostra 1 animal a menos e a transferência não deixa mover
 * o animal morto).
 *
 * Os executores só DECLARAM os efeitos (função pura). O núcleo aplica e
 * desfaz sobre o banco local (`BancoLocalOtimista`) e calcula a visão
 * otimista a partir dos itens não enviados.
 */
export type EfeitoOtimista =
  | { tipo: 'animais_lote'; loteId: string; delta: number }
  | { tipo: 'pasto_abastecido'; pastoId: string; data: string /* yyyy-mm-dd */ }
  | { tipo: 'lote_novo'; lote: { id: string; pasture_id?: string | null; animal_count?: number; [k: string]: unknown } }
  | { tipo: 'lote_alterado'; loteId: string; campos: Record<string, unknown> }
  | { tipo: 'lote_removido'; loteId: string }
  /**
   * Baixa (ou entrada) no estoque de um insumo, em kg: `current_stock` de
   * `supplement_ingredients`. Sem a linha no aparelho (pacote sem a 0041),
   * não faz nada.
   */
  | { tipo: 'estoque_insumo'; insumoId: string; deltaKg: number };

/**
 * Interface mínima do banco local (`sal-campo`, `src/lib/bancoLocal.ts`) já
 * presa a UM escopo (fazenda + usuário). Os testes usam um banco falso em
 * memória (`criarBancoLocalFalso`).
 * Registros tocados por efeito otimista recebem `_pendentes: string[]` com os
 * ids dos itens da outbox que ainda não subiram ("aguardando envio").
 */
export interface BancoLocalOtimista {
  obter<T extends { id: string }>(tabela: TabelaLocal, id: string): Promise<T | undefined>;
  gravar<T extends { id: string }>(tabela: TabelaLocal, registro: T): Promise<void>;
  remover(tabela: TabelaLocal, id: string): Promise<void>;
  /**
   * Todas as linhas da tabela (no escopo do banco). Opcional: só a faxina de
   * `_pendentes` órfãos (#57) precisa dela; sem ela, a faxina não roda.
   */
  listar?<T extends { id: string }>(tabela: TabelaLocal): Promise<T[]>;
}

/**
 * Banco local do app: escolhe o escopo de cada item (`farmId` + `usuarioId`).
 * `null` quando o item não tem escopo (ex.: lançamento antigo sem usuário):
 * aí o efeito não é gravado e só a visão calculada vale.
 */
export interface BancoLocalPorEscopo {
  doItem(item: Pick<ItemOutbox, 'farmId' | 'usuarioId'>): BancoLocalOtimista | null;
}

/** Nomes das tabelas do banco local 'sal-campo' tocadas pelos efeitos. */
export type TabelaLocal =
  | 'lots'
  | 'pastures'
  | 'distribuicoes'
  | 'mortes'
  | 'nascimentos'
  | 'transferencias'
  | 'supplement_ingredients';

// ─── Executor ──────────────────────────────────────────────────────────────

/** Contexto passado ao executor em cada envio. */
export interface ContextoEnvio {
  /** Número desta tentativa (1 na primeira). */
  tentativa: number;
  /**
   * Efeitos otimistas dos itens `falhou` que vieram ANTES deste na fila (por
   * `seq`). Quem confere a "base" lida na tela (ex.: ajuste de quantidade) usa
   * isto para não tratar como conflito o que um item anterior falho nunca
   * aplicou no servidor. Ausente fora do processador.
   */
  efeitosDeFalhosAnteriores?: () => Promise<Array<EfeitoOtimista & { itemId?: string }>>;
}

/**
 * Um executor por tipo. Envia UMA operação ao servidor de forma idempotente.
 *
 * Contrato de `executar`:
 * - resolve  → o servidor aplicou (ou já tinha aplicado: "já processada",
 *              23505 em insert com id do cliente etc. contam como sucesso);
 * - rejeita com `ErroPermanente` → regra de negócio recusou; reenviar não muda
 *              nada (ex.: QUANTIDADE_INSUFICIENTE, PERMISSAO_NEGADA);
 * - rejeita com `ErroTemporario` → tentar de novo depois (ex.: 5xx da RPC);
 * - rejeita com qualquer outro erro → o núcleo classifica com
 *              `classificarErroDeSync` (sem-rede, sem-sessão, temporário,
 *              permanente). `NAO_AUTENTICADO` deve virar erro `sem-sessao`
 *              (use `ErroSemSessao`).
 */
export interface Executor<P = unknown> {
  tipo: TipoOperacao;
  /** "Morte", "Transferência"… */
  rotulo: string;
  /** Descrição curta para a tela de Pendências. */
  descrever(payload: P): string;
  executar(payload: P, item: ItemOutbox<P>, ctx: ContextoEnvio): Promise<void>;
  /** ids de entidades criadas por esta operação (dependência automática). */
  entidadesCriadas?(payload: P): string[];
  /** ids de entidades usadas por esta operação (dependência automática). */
  entidadesUsadas?(payload: P): string[];
  /** Efeitos otimistas (função pura). */
  efeitos?(payload: P): EfeitoOtimista[];
  /**
   * Validação do payload editado na tela "Corrigir". Retorna mensagem de erro
   * em pt-BR ou `null` se estiver ok. Sem esta função, o item não é editável.
   */
  validarCorrecao?(payload: P): string | null;
}

// ─── Migração das filas antigas ────────────────────────────────────────────

/** Item já convertido, pronto para entrar na outbox. */
export interface ItemMigrado<P = unknown> {
  /** Use o id antigo quando ele já era a chave de idempotência (evita duplicar). */
  id: string;
  tipo: TipoOperacao;
  payload: P;
  /** Epoch ms original do lançamento (mantém a ordem). */
  criadoEm: number;
  usuarioId?: string;
  farmId?: string;
  /** Se veio de uma fila de falhas: entra direto como `falhou`, com este erro. */
  falhou?: { mensagem: string; codigo?: string };
  /**
   * Dependências explícitas que o item já tinha (ids de outros itens). Só as
   * que estiverem na fila depois da migração são mantidas.
   */
  dependeDe?: string[];
}

/**
 * Lê UMA fila antiga e converte os itens. NÃO apaga a fila: o núcleo apaga
 * (`limpar`) só depois de gravar todos os itens na outbox.
 */
export interface MigradorFilaAntiga {
  /** Nome para log (ex.: "IDB fila de mortes"). */
  nome: string;
  ler(): Promise<ItemMigrado[]>;
  limpar(): Promise<void>;
}
