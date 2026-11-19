/**
 * Núcleo da outbox: fábrica `criarOutbox` com todas as operações da API.
 *
 * Tudo que vem de fora (armazém, rede/sessão/relógio, trava entre abas,
 * eventos do navegador) é injetado, para os testes montarem cenários de dias
 * sem sinal, duas abas e app fechado no meio do envio. `index.ts` mantém a
 * instância única do app (Dexie + navegador).
 */
import { itemEDependentes, type ArmazemOutbox, type ResultadoCas } from './armazem';
import type { AmbienteOutbox } from './ambiente';
import type { TravaOutbox } from './trava';
import type {
  BancoLocalOtimista,
  BancoLocalPorEscopo,
  EfeitoOtimista,
  ErroDoItem,
  Executor,
  ItemMigrado,
  ItemOutbox,
  ItemOutboxVisivel,
  MigradorFilaAntiga,
  ResumoPendencias,
  TipoOperacao,
} from './tipos';
import { ErroCorrecaoInvalida, ErroOutboxCheia, ErroSemEspaco } from './erros';
import {
  classificarErroOutbox,
  erroSemExecutor,
  montarErroDoItem,
} from './classificacao';
import {
  aplicarEfeitos,
  calcularPastosAbastecidos,
  calcularVisaoOtimista,
  confirmarEfeitos,
  desfazerEfeitos,
  limparPendentesOrfaos,
  reaplicarEfeitos,
  type EfeitoDoItem,
} from './otimista';
import {
  BACKOFF_BASE_MS,
  BACKOFF_JITTER,
  BACKOFF_TETO_MS,
  ESPACO_MINIMO_BYTES,
  EVENTO_DADOS_ENVIADOS,
  INTERVALO_PROCESSAMENTO_MS,
  LIMITE_OUTBOX,
  MAX_TENTATIVAS_TEMPORARIO,
  VERSAO_EXPORTACAO,
} from './constantes';

// ─── Tipos públicos da fábrica ─────────────────────────────────────────────

export interface OpcoesEnfileirar {
  /** Chave de idempotência. Padrão: `crypto.randomUUID()`. Se já existir, devolve o item existente. */
  id?: string;
  /** Dependências explícitas (além das automáticas por `cria`/`usa`). */
  dependeDe?: string[];
  usuarioId?: string;
  farmId?: string;
}

export interface IdentidadeOutbox {
  farmId?: string;
  usuarioId?: string;
}

export interface AlvoDeEventos {
  addEventListener(tipo: string, fn: (evento: Event) => void): void;
  removeEventListener(tipo: string, fn: (evento: Event) => void): void;
  dispatchEvent?(evento: Event): boolean;
}

export interface DocumentoVisivel extends AlvoDeEventos {
  visibilityState: string;
}

export interface EstimativaEspaco {
  quota?: number;
  usage?: number;
}

/** Canal entre abas (subconjunto de `BroadcastChannel`). */
export interface CanalEntreAbas {
  postMessage(mensagem: unknown): void;
  onmessage: ((evento: MessageEvent) => void) | null;
  close(): void;
}

export interface OpcoesOutbox {
  armazem: ArmazemOutbox;
  ambiente: AmbienteOutbox;
  trava: TravaOutbox;
  executores?: Executor[];
  migradores?: MigradorFilaAntiga[];
  /**
   * Banco local para gravar os efeitos otimistas: um banco só (testes) ou um
   * que escolhe o escopo de cada item (app). Sem ele, só a visão calculada.
   */
  bancoLocal?: BancoLocalOtimista | BancoLocalPorEscopo | null;
  /**
   * Quem está logado agora. Completa `farmId`/`usuarioId` do lançamento quando
   * o fluxo não os passou (o escopo do banco local depende deles).
   */
  identidade?: (() => IdentidadeOutbox | null) | null;
  /** Relógio (epoch ms). Padrão: `ambiente.agora`. */
  relogio?: () => number;
  /** Fonte do jitter do backoff, em [0, 1). Padrão: `Math.random`. */
  aleatorio?: () => number;
  /** Teto de tentativas de erro temporário. Padrão: `MAX_TENTATIVAS_TEMPORARIO` (8). */
  maxTentativasTemporario?: number;
  /** Onde ouvir `online` e disparar `EVENTO_DADOS_ENVIADOS`. Padrão: `window`. */
  janela?: AlvoDeEventos | null;
  /** Onde ouvir `visibilitychange`. Padrão: `document`. */
  documento?: DocumentoVisivel | null;
  /**
   * Propagação entre abas: nome do `BroadcastChannel`, ou uma fábrica de canal.
   * Padrão: nenhum (o singleton do app usa `'outbox'`).
   */
  canal?: string | (() => CanalEntreAbas | null) | null;
  /** Espaço livre do aparelho. Padrão: `navigator.storage.estimate()`, quando existir. */
  estimarEspaco?: () => Promise<EstimativaEspaco | undefined>;
  /** Intervalo do disparo periódico. Padrão: 60 s. */
  intervaloMs?: number;
  /** Limite de itens. Padrão: `LIMITE_OUTBOX`. */
  limite?: number;
  /** Gerador de ids. Padrão: `crypto.randomUUID()`. */
  gerarId?: () => string;
}

export interface Outbox {
  enfileirar<P>(tipo: TipoOperacao, payload: P, opcoes?: OpcoesEnfileirar): Promise<ItemOutbox<P>>;
  contarPendencias(): Promise<ResumoPendencias>;
  listarPendencias(): Promise<ItemOutboxVisivel[]>;
  tentarDeNovo(id: string): Promise<void>;
  corrigir(id: string, payload: unknown): Promise<void>;
  descartar(id: string): Promise<{ descartados: string[] }>;
  exportarPendencias(): Promise<string>;
  assinarPendencias(fn: (resumo: ResumoPendencias) => void): () => void;
  processarAgora(): Promise<void>;
  /** Liga a outbox (recupera, migra, instala disparos). Devolve `parar`. */
  iniciar(): () => void;
  /** Resolve quando a recuperação e a migração do `iniciar` terminaram. */
  pronto(): Promise<void>;
  registrarExecutores(executores: Executor[]): void;
  registrarMigradores(migradores: MigradorFilaAntiga[]): void;
  /**
   * Efeitos dos itens ainda não enviados, em ordem de `seq`. Itens `falhou`
   * ficam de fora (não contam cabeças nem bloqueiam pasto) salvo `incluirFalhos`.
   */
  efeitosPendentes(opcoes?: { incluirFalhos?: boolean; incluirBloqueados?: boolean }): Promise<EfeitoDoItem[]>;
  aplicarVisaoOtimista<L extends { id: string; animal_count?: number | null; _pendentes?: string[] }>(
    lotes: L[],
  ): Promise<L[]>;
  pastosAbastecidosPendentes(data: string): Promise<Set<string>>;
  /** Define (ou tira, com `null`) o banco local dos efeitos otimistas. */
  definirBancoLocal(banco: BancoLocalOtimista | BancoLocalPorEscopo | null): void;
  /**
   * Define (ou tira) a identidade de quem está logado. A partir da primeira vez
   * que há uma identidade configurada a fila é ESCOPADA (#15): só os itens do
   * usuário/fazenda atuais são enviados, listados, contados, descartados ou
   * corrigidos. `null` depois disso congela tudo (ninguém logado).
   */
  definirIdentidade(fn: (() => IdentidadeOutbox | null) | null): void;
  /** Itens sem dono (migrados de versões antigas): não sobem sozinhos. Quantos há? */
  contarItensSemDono(): Promise<number>;
  /** Passa os itens sem dono para a identidade atual (ação explícita do usuário). Devolve quantos. */
  adotarItensSemDono(): Promise<number>;
  /**
   * Reaplica no banco local os efeitos dos itens não enviados (idempotente).
   * `banco`: aplica tudo nele (já preso a um escopo); sem ele, cada item vai
   * para o banco do seu escopo. `itens`: só estes (ex.: os do escopo, lidos
   * dentro da transação do pacote de campo); sem eles, todos os da fila.
   */
  reaplicarEfeitosPendentes(banco?: BancoLocalOtimista | null, itens?: ItemOutbox[]): Promise<void>;
  /** Roda a migração das filas antigas (o `iniciar` já chama). */
  migrar(): Promise<void>;
  /** `enviando` → `pendente` (o `iniciar` já chama). */
  recuperarEnviando(): Promise<void>;
}

/** Chave em `outbox_meta` com os ids já migrados das filas antigas. */
export const CHAVE_MIGRADOS = 'migrados';

/** Quanto `enfileirar` espera a migração do `iniciar` antes de seguir mesmo assim. */
const ESPERA_MAXIMA_INICIO_MS = 5_000;

type Mensagem = { tipo: 'mudou' };

// ─── Funções puras ─────────────────────────────────────────────────────────

/** Atraso do backoff para a N-ésima tentativa (1, 2, 3…): 30 s × 2^(N−1), teto 30 min, +até 10%. */
export function atrasoDeBackoff(tentativas: number, aleatorio: () => number = Math.random): number {
  const base = BACKOFF_BASE_MS * 2 ** Math.max(0, tentativas - 1);
  const comJitter = base * (1 + BACKOFF_JITTER * aleatorio());
  return Math.round(Math.min(comJitter, BACKOFF_TETO_MS));
}

/**
 * Para cada item não-`falhou` bloqueado por uma dependência que falhou
 * (direta ou indiretamente), o id do item que falhou na raiz.
 */
export function calcularBloqueios(itens: ItemOutbox[]): Map<string, string> {
  const porId = new Map(itens.map((i) => [i.id, i]));
  const raiz = new Map<string, string>();
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const item of itens) {
      if (item.estado === 'falhou' || raiz.has(item.id)) continue;
      for (const dep of item.dependeDe ?? []) {
        const outro = porId.get(dep);
        if (!outro) continue;
        const causa = outro.estado === 'falhou' ? outro.id : raiz.get(dep);
        if (causa) {
          raiz.set(item.id, causa);
          mudou = true;
          break;
        }
      }
    }
  }
  return raiz;
}

function intersecta(a: string[] | undefined, b: string[] | undefined): boolean {
  if (!a?.length || !b?.length) return false;
  const conjunto = new Set(a);
  return b.some((x) => conjunto.has(x));
}

function semVazios(lista: string[]): string[] | undefined {
  const unicos = [...new Set(lista.filter(Boolean))];
  return unicos.length ? unicos : undefined;
}

function gerarIdPadrao(): string {
  return crypto.randomUUID();
}

async function estimarEspacoPadrao(): Promise<EstimativaEspaco | undefined> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage?.estimate) return undefined;
  return storage.estimate();
}

function criarCanal(opcao: OpcoesOutbox['canal']): CanalEntreAbas | null {
  if (!opcao) return null;
  if (typeof opcao === 'function') return opcao();
  if (typeof BroadcastChannel === 'undefined') return null;
  try {
    return new BroadcastChannel(opcao) as unknown as CanalEntreAbas;
  } catch {
    return null;
  }
}

function avisar(mensagem: string, erro?: unknown) {
  console.warn(`[outbox] ${mensagem}`, erro ?? '');
}

// ─── Fábrica ───────────────────────────────────────────────────────────────

const MSG_FALHA_CORRIGIR = 'Não foi possível salvar a correção no aparelho. Nada foi alterado; tente de novo.';
const MSG_FALHA_DESFAZER = 'Não foi possível desfazer o lançamento no aparelho. Tente de novo.';

export function criarOutbox(opcoes: OpcoesOutbox): Outbox {
  const { armazem, ambiente, trava } = opcoes;
  const agora = opcoes.relogio ?? (() => ambiente.agora());
  const aleatorio = opcoes.aleatorio ?? Math.random;
  const maxTentativasTemporario = opcoes.maxTentativasTemporario ?? MAX_TENTATIVAS_TEMPORARIO;
  const limite = opcoes.limite ?? LIMITE_OUTBOX;
  const intervaloMs = opcoes.intervaloMs ?? INTERVALO_PROCESSAMENTO_MS;
  const gerarId = opcoes.gerarId ?? gerarIdPadrao;
  const estimarEspaco = opcoes.estimarEspaco ?? estimarEspacoPadrao;
  const janela: AlvoDeEventos | null =
    opcoes.janela !== undefined ? opcoes.janela : typeof window !== 'undefined' ? window : null;
  const documento: DocumentoVisivel | null =
    opcoes.documento !== undefined
      ? opcoes.documento
      : typeof document !== 'undefined'
        ? document
        : null;

  const executores = new Map<string, Executor>();
  const migradores: MigradorFilaAntiga[] = [];
  let bancoLocal: BancoLocalOtimista | BancoLocalPorEscopo | null = opcoes.bancoLocal ?? null;
  let identidade: (() => IdentidadeOutbox | null) | null = opcoes.identidade ?? null;
  /**
   * Fila escopada por dono (#15): ligada assim que existe uma identidade
   * configurada. Sem identidade nunca configurada (testes, uso simples) a fila
   * não é filtrada. Depois de ligada, "ninguém logado" = nada é do escopo.
   */
  let escopar = identidade !== null;

  for (const e of opcoes.executores ?? []) executores.set(e.tipo, e);
  migradores.push(...(opcoes.migradores ?? []));

  // Estado da instância.
  let inicio: Promise<void> = Promise.resolve();
  let iniciada = false;
  /** Falso enquanto o `iniciar` recupera/migra a fila: a faxina de órfãos espera (itens migrados ainda não têm marca). */
  let inicioConcluido = true;
  let execucao: Promise<void> | null = null;
  let pedirDeNovo = false;
  let timerAcordar: ReturnType<typeof setTimeout> | null = null;
  let canal: CanalEntreAbas | null = null;
  let pararDisparos: (() => void) | null = null;

  // ── Executor / efeitos (protegidos contra bug de executor) ──

  function efeitosDe(item: Pick<ItemOutbox, 'tipo' | 'payload'>): EfeitoOtimista[] {
    const executor = executores.get(item.tipo);
    try {
      return executor?.efeitos?.(item.payload) ?? [];
    } catch (erro) {
      avisar(`efeitos() de "${item.tipo}" lançou erro`, erro);
      return [];
    }
  }

  function criaEUsa(tipo: TipoOperacao, payload: unknown): { cria?: string[]; usa?: string[] } {
    const executor = executores.get(tipo);
    try {
      return {
        cria: semVazios(executor?.entidadesCriadas?.(payload) ?? []),
        usa: semVazios(executor?.entidadesUsadas?.(payload) ?? []),
      };
    } catch (erro) {
      avisar(`entidades de "${tipo}" lançaram erro`, erro);
      return {};
    }
  }

  /** Dependências automáticas: itens ainda na fila que criam algo que o novo usa. */
  function dependenciasAutomaticas(fila: ItemOutbox[], usa: string[] | undefined, proprioId: string) {
    return fila.filter((i) => i.id !== proprioId && intersecta(i.cria, usa)).map((i) => i.id);
  }

  /**
   * Dependências explícitas do item que ainda valem (só ids que ainda estão na
   * fila: as órfãs saem). Itens gravados antes de `dependeDeExplicito` existir
   * não distinguem origem; heurística: o `dependeDe` antigo menos o que as
   * automáticas do `usa` ANTIGO produziriam hoje é tratado como explícito.
   * (Limite: se uma automática antiga já saiu da fila, ela cai como "explícita"
   * e, por ser órfã, é descartada pelo filtro de fila.)
   */
  function dependenciasExplicitasAtuais(item: ItemOutbox, fila: ItemOutbox[], anteriores: ItemOutbox[]) {
    const naFila = new Set(fila.map((i) => i.id));
    const antigas =
      item.dependeDeExplicito ??
      (() => {
        const automaticasAntigas = new Set(dependenciasAutomaticas(anteriores, item.usa, item.id));
        return (item.dependeDe ?? []).filter((d) => !automaticasAntigas.has(d));
      })();
    return semVazios(antigas.filter((d) => naFila.has(d) && d !== item.id));
  }

  /** Banco local do escopo do item (ou o banco único, nos testes). */
  function bancoDo(
    item: Pick<ItemOutbox, 'farmId' | 'usuarioId'>,
    estrito = false,
  ): BancoLocalOtimista | null {
    if (!bancoLocal) return null;
    if ('doItem' in bancoLocal) {
      try {
        return bancoLocal.doItem(item);
      } catch (erro) {
        avisar('falha ao escolher o banco local do lançamento', erro);
        // Em descartar/corrigir, falhar aqui NÃO pode virar "desfez com sucesso".
        if (estrito) throw erro;
        return null;
      }
    }
    return bancoLocal;
  }

  /**
   * Best-effort: só loga. Use onde a falha é recuperável (aplicar no
   * enfileirar/confirmar; `reaplicarEfeitosPendentes` refaz no próximo boot).
   */
  async function comBanco(
    item: Pick<ItemOutbox, 'farmId' | 'usuarioId'>,
    acao: (banco: BancoLocalOtimista) => Promise<void>,
    rotulo: string,
  ) {
    try {
      await comBancoOuFalhar(item, acao, rotulo);
    } catch {
      // já logado em comBancoOuFalhar
    }
  }

  /** Igual a `comBanco`, mas loga E relança: o chamador decide (descartar/corrigir). */
  async function comBancoOuFalhar(
    item: Pick<ItemOutbox, 'farmId' | 'usuarioId'>,
    acao: (banco: BancoLocalOtimista) => Promise<void>,
    rotulo: string,
  ) {
    try {
      const banco = bancoDo(item, true);
      if (!banco) return;
      await acao(banco);
    } catch (erro) {
      avisar(`falha ao ${rotulo} efeitos otimistas`, erro);
      throw erro;
    }
  }

  /**
   * Desfaz os efeitos do item UM A UM (ordem inversa). Se um falhar, reaplica
   * os que já tinham sido desfeitos (mais o que falhou, que pode ter ficado
   * pela metade; `aplicar` é idempotente) e relança. Assim a falha nunca deixa
   * o efeito do item só parcialmente desfeito.
   */
  async function desfazerTudoOuReverter(item: ItemOutbox, efeitoAtivo = true): Promise<void> {
    const efeitos = efeitosDe(item);
    const desfeitos: EfeitoOtimista[] = [];
    for (const efeito of [...efeitos].reverse()) {
      try {
        await comBancoOuFalhar(item, (banco) => desfazerEfeitos(banco, item.id, [efeito]), 'desfazer');
        desfeitos.push(efeito);
      } catch (erro) {
        // Item cujo efeito NÃO estava aplicado (`falhou`): reaplicar criaria um
        // efeito de um lançamento que não será enviado (borda do #57).
        if (efeitoAtivo) {
          const refazer = efeitos.filter((e) => e === efeito || desfeitos.includes(e));
          await comBanco(item, (banco) => aplicarEfeitos(banco, item.id, refazer), 'reaplicar');
        }
        throw erro;
      }
    }
  }

  /**
   * Itens cujo efeito otimista NÃO deve estar aplicado: os `falhou` e os que
   * dependem (direta ou indiretamente) de um que falhou, pois não serão
   * enviados até a raiz ser resolvida (#36).
   */
  function inativosDe(fila: ItemOutbox[]): Set<string> {
    const bloqueados = calcularBloqueios(fila);
    return new Set(fila.filter((i) => i.estado === 'falhou' || bloqueados.has(i.id)).map((i) => i.id));
  }

  /** Item acabou de virar `falhou`: tira o efeito dele e dos itens que ficaram bloqueados por ele. */
  async function desfazerDoFalhoEDependentes(item: ItemOutbox): Promise<void> {
    const fila = await armazem.listarPorSeq();
    const bloqueados = calcularBloqueios(fila);
    const alvos = [item, ...fila.filter((i) => bloqueados.get(i.id) === item.id)];
    // Ordem inversa de `seq` (inclusive com dependência explícita para item posterior)
    for (const alvo of [...alvos].sort((a, b) => b.seq - a.seq)) {
      await comBanco(alvo, (banco) => desfazerEfeitos(banco, alvo.id, efeitosDe(alvo)), 'desfazer');
    }
  }

  /**
   * Reaplica o efeito dos candidatos (em ordem de `seq`) que agora estão ativos:
   * a raiz foi retomada/corrigida, ou o item é novo. Idempotente (`_pendentes`).
   */
  async function aplicarOsAtivos(candidatos: ItemOutbox[], estrito = false): Promise<void> {
    if (!candidatos.length) return;
    const inativos = inativosDe(await armazem.listarPorSeq());
    const ids = new Set(candidatos.map((c) => c.id));
    const atuais = (await armazem.listarPorSeq()).filter((i) => ids.has(i.id) && !inativos.has(i.id));
    for (const alvo of atuais) {
      const aplicar = (banco: BancoLocalOtimista) => aplicarEfeitos(banco, alvo.id, efeitosDe(alvo));
      if (estrito) await comBancoOuFalhar(alvo, aplicar, 'aplicar');
      else await comBanco(alvo, aplicar, 'aplicar');
    }
  }

  /** Fila e banco local na MESMA transação (app): a falha reverte os dois lados. */
  function temTransacaoUnica(): boolean {
    return armazem.efeitosNaTransacao === true && typeof armazem.transacaoComEfeitos === 'function';
  }

  function quemEstaLogado(): IdentidadeOutbox | null {
    try {
      return identidade?.() ?? null;
    } catch (erro) {
      avisar('falha ao ler quem está logado', erro);
      return null;
    }
  }

  /** O item é de quem está logado agora? (sem escopo configurado: tudo é.) */
  function doEscopoAtual(item: ItemOutbox): boolean {
    if (!escopar) return true;
    const logado = quemEstaLogado();
    if (!logado?.usuarioId) return false;
    // Item sem dono (migrado): só vira de alguém por adoção explícita.
    if (!item.usuarioId || item.usuarioId !== logado.usuarioId) return false;
    if (item.farmId && item.farmId !== logado.farmId) return false;
    return true;
  }

  /** A fila só com os itens de quem está logado (leitura, envio, contagem, efeitos). */
  async function filaDoEscopo(): Promise<ItemOutbox[]> {
    const todos = await armazem.listarPorSeq();
    return escopar ? todos.filter(doEscopoAtual) : todos;
  }

  // ── Notificação ──

  const assinantes = new Set<(resumo: ResumoPendencias) => void>();
  let notificacaoAgendada = false;
  let difundir = false;

  function agendarNotificacao() {
    if (notificacaoAgendada) return;
    notificacaoAgendada = true;
    void Promise.resolve().then(async () => {
      notificacaoAgendada = false;
      if (difundir) {
        difundir = false;
        try {
          canal?.postMessage({ tipo: 'mudou' } satisfies Mensagem);
        } catch (erro) {
          avisar('falha ao avisar outras abas', erro);
        }
      }
      if (!assinantes.size) return;
      try {
        const resumo = await contarPendencias();
        for (const fn of [...assinantes]) {
          try {
            fn(resumo);
          } catch (erro) {
            avisar('assinante lançou erro', erro);
          }
        }
      } catch (erro) {
        avisar('falha ao contar pendências', erro);
      }
    });
  }

  /** Mudança feita nesta aba: avisa os assinantes daqui e as outras abas. */
  function notificar() {
    difundir = true;
    agendarNotificacao();
  }

  function abrirCanal() {
    if (canal) return;
    canal = criarCanal(opcoes.canal);
    if (!canal) return;
    canal.onmessage = () => {
      // Outra aba mudou a fila: atualiza os assinantes daqui e, se esta aba
      // está processando, faz mais uma rodada no fim (pega o item novo).
      if (execucao) pedirDeNovo = true;
      agendarNotificacao();
    };
  }

  function fecharCanal() {
    if (!canal) return;
    canal.onmessage = null;
    try {
      canal.close();
    } catch {
      /* já fechado */
    }
    canal = null;
  }

  // ── Leitura ──

  async function contarPendencias(): Promise<ResumoPendencias> {
    const itens = await filaDoEscopo();
    const bloqueios = calcularBloqueios(itens);
    let aguardando = 0;
    let comProblema = 0;
    let maisAntigoEm: number | undefined;
    let emEnvio = 0;
    for (const item of itens) {
      if (item.estado === 'falhou') comProblema++;
      else aguardando++;
      if (item.estado === 'enviando') emEnvio++;
      if (maisAntigoEm === undefined || item.criadoEm < maisAntigoEm) maisAntigoEm = item.criadoEm;
    }
    const resumo: ResumoPendencias = {
      aguardando,
      comProblema,
      total: aguardando + comProblema,
      bloqueados: bloqueios.size,
      emEnvio,
    };
    if (maisAntigoEm !== undefined) resumo.maisAntigoEm = maisAntigoEm;
    return resumo;
  }

  async function listarPendencias(): Promise<ItemOutboxVisivel[]> {
    const itens = await filaDoEscopo();
    const bloqueios = calcularBloqueios(itens);
    return itens.map((item) => {
      const executor = executores.get(item.tipo);
      let descricao = '';
      try {
        descricao = executor?.descrever(item.payload) ?? '';
      } catch (erro) {
        avisar(`descrever() de "${item.tipo}" lançou erro`, erro);
      }
      const visivel: ItemOutboxVisivel = {
        ...item,
        rotulo: executor?.rotulo ?? String(item.tipo),
        descricao,
        editavel: !!executor?.validarCorrecao,
      };
      const bloqueadoPor = bloqueios.get(item.id);
      if (bloqueadoPor) visivel.bloqueadoPor = bloqueadoPor;
      return visivel;
    });
  }

  async function efeitosPendentes(opcoes?: { incluirFalhos?: boolean; incluirBloqueados?: boolean }): Promise<EfeitoDoItem[]> {
    const fila = await filaDoEscopo();
    // `incluirBloqueados`: itens parados por dependência falha entram (a guarda do ajuste de
    // quantidade precisa enxergá-los: voltam a contar quando a raiz for resolvida).
    const inativos = opcoes?.incluirFalhos
      ? new Set<string>()
      : opcoes?.incluirBloqueados
        ? new Set(fila.filter((i) => i.estado === 'falhou').map((i) => i.id))
        : inativosDe(fila);
    const itens = fila.filter((item) => !inativos.has(item.id));
    return itens.flatMap((item) => efeitosDe(item).map((e) => ({ ...e, itemId: item.id })));
  }

  async function exportarPendencias(): Promise<string> {
    const itens = await listarPendencias();
    return JSON.stringify(
      {
        versao: VERSAO_EXPORTACAO,
        exportadoEm: new Date(agora()).toISOString(),
        total: itens.length,
        itens,
      },
      null,
      2,
    );
  }

  // ── Início ──

  async function aguardarInicio() {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const limiteDeEspera = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, ESPERA_MAXIMA_INICIO_MS);
    });
    try {
      await Promise.race([inicio, limiteDeEspera]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // ── Enfileirar ──

  async function enfileirar<P>(
    tipo: TipoOperacao,
    payload: P,
    opcoesItem: OpcoesEnfileirar = {},
  ): Promise<ItemOutbox<P>> {
    if (!executores.has(tipo)) {
      throw new Error(`outbox: tipo de lançamento sem executor registrado ("${tipo}").`);
    }
    // Itens migrados das filas antigas são mais antigos: entram primeiro.
    await aguardarInicio();

    if (opcoesItem.id) {
      const existente = await armazem.obter(opcoesItem.id);
      if (existente) return existente as ItemOutbox<P>;
    }

    if ((await armazem.contar()) >= limite) throw new ErroOutboxCheia(limite);

    try {
      const estimativa = await estimarEspaco();
      if (
        estimativa &&
        typeof estimativa.quota === 'number' &&
        typeof estimativa.usage === 'number' &&
        estimativa.quota - estimativa.usage < ESPACO_MINIMO_BYTES
      ) {
        throw new ErroSemEspaco();
      }
    } catch (erro) {
      if (erro instanceof ErroSemEspaco) throw erro;
      // Falha ao estimar não impede salvar.
    }

    const id = opcoesItem.id ?? gerarId();
    const { cria, usa } = criaEUsa(tipo, payload);

    let gravado: ItemOutbox<P> | undefined;
    let novo = false;
    await armazem.transacao(async () => {
      const existente = await armazem.obter(id);
      if (existente) {
        gravado = existente as ItemOutbox<P>;
        return;
      }
      const fila = await armazem.listarPorSeq();
      const seq = await armazem.proximoSeq();
      const dependeDe = semVazios([
        ...(opcoesItem.dependeDe ?? []),
        ...dependenciasAutomaticas(fila, usa, id),
      ]);
      const item: ItemOutbox<P> = {
        id,
        seq,
        tipo,
        payload,
        estado: 'pendente',
        tentativas: 0,
        proximaTentativa: 0,
        criadoEm: agora(),
      };
      if (dependeDe) item.dependeDe = dependeDe;
      const explicitas = semVazios(opcoesItem.dependeDe ?? []);
      if (explicitas) item.dependeDeExplicito = explicitas;
      if (opcoesItem.usuarioId) item.usuarioId = opcoesItem.usuarioId;
      if (opcoesItem.farmId) item.farmId = opcoesItem.farmId;
      // O fluxo não disse quem lançou: usa quem está logado (mesma fazenda).
      const logado = quemEstaLogado();
      if (logado) {
        if (!item.farmId && logado.farmId) item.farmId = logado.farmId;
        if (!item.usuarioId && logado.usuarioId && (!logado.farmId || logado.farmId === item.farmId)) {
          item.usuarioId = logado.usuarioId;
        }
      }
      if (cria) item.cria = cria;
      if (usa) item.usa = usa;
      novo = await armazem.inserirSeAusente(item as ItemOutbox);
      gravado = novo ? item : ((await armazem.obter(id)) as ItemOutbox<P>);
    });
    if (!gravado) throw new Error('outbox: não foi possível gravar o lançamento.');

    if (novo) {
      const item = gravado as ItemOutbox<P>;
      await aplicarOsAtivos([item as ItemOutbox]);
      notificar();
      void processarAgora();
    }
    return gravado;
  }

  // ── Processamento ──

  function agendarAcordar(quando: number) {
    if (!iniciada) return;
    if (timerAcordar) clearTimeout(timerAcordar);
    const espera = Math.max(0, quando - agora()) + 50;
    timerAcordar = setTimeout(() => {
      timerAcordar = null;
      void processarAgora();
    }, espera);
  }

  interface ResultadoRodada {
    enviados: number;
    /** O passe deve parar (backoff, sem rede, sem sessão). */
    parou: boolean;
  }

  async function rodada(): Promise<ResultadoRodada> {
    const itens = await filaDoEscopo();
    const naFila = new Set(itens.map((i) => i.id));
    const enviados = new Set<string>();
    /** Falhou ou bloqueado por algo que falhou (direta ou indiretamente). */
    const travados = new Set<string>();

    proximo: for (const instantaneo of itens) {
      // Relê: pode ter sido descartado/corrigido enquanto o anterior subia.
      let lido = await armazem.obter(instantaneo.id);
      if (!lido) {
        naFila.delete(instantaneo.id);
        continue;
      }
      let item: ItemOutbox = lido;
      let executor: Executor | undefined;
      let marca: ResultadoCas = 'alterado';
      // Até 4 leituras: se outra aba corrige o item entre a leitura e a marca
      // (`alterado`), TODA a avaliação (falhou, dependências, backoff, executor)
      // é refeita sobre o item relido, nunca sobre a versão velha.
      for (let tentativa = 0; tentativa < 4; tentativa++) {
        if (item.estado === 'falhou') {
          travados.add(item.id);
          continue proximo;
        }
        const deps = item.dependeDe ?? [];
        if (deps.some((d) => travados.has(d))) {
          travados.add(item.id);
          continue proximo;
        }
        // Dependência ainda na fila e não enviada (só acontece com dependência
        // explícita para um item posterior): espera, sem segurar os outros.
        if (deps.some((d) => naFila.has(d) && !enviados.has(d))) continue proximo;

        if (item.proximaTentativa > agora()) {
          agendarAcordar(item.proximaTentativa);
          return { enviados: enviados.size, parou: true };
        }

        executor = executores.get(item.tipo);
        if (!executor) {
          await armazem.atualizar(item.id, { estado: 'falhou', erro: erroSemExecutor(item.tipo, agora()) });
          // Os dependentes ficam bloqueados: o efeito deles sai também (#36)
          await desfazerDoFalhoEDependentes(item);
          travados.add(item.id);
          notificar();
          continue proximo;
        }

        // CAS: só marca se o item ainda existe, o payload é o que lemos e
        // ninguém o marcou `enviando`.
        marca = await armazem.atualizarSeNaoEnviando(item.id, { estado: 'enviando' }, { payload: item.payload });
        if (marca !== 'alterado') break;
        lido = await armazem.obter(item.id);
        if (!lido) {
          marca = 'ausente';
          break;
        }
        item = lido;
      }
      if (marca === 'ausente') {
        naFila.delete(item.id);
        continue;
      }
      // Ainda mudando a cada leitura: acorda de novo logo, sem enviar versão velha.
      if (marca === 'alterado' || !executor) {
        agendarAcordar(agora());
        return { enviados: enviados.size, parou: true };
      }
      // `marca === 'enviando'` aqui é RESÍDUO: estamos dentro da trava, então
      // nenhuma outra aba está enviando. Sobrou de uma aba que morreu ou de um
      // `catch` cujo `atualizar` também falhou. Assume o item e envia (a
      // idempotência pelo `id` protege contra duplicar no servidor); parar aqui
      // travaria a fila e deixaria a UI em "Enviando…" sem saída.
      // A UI (esta aba e as outras) passa a mostrar "Enviando…" e bloqueia as ações.
      notificar();
      try {
        await executor.executar(item.payload, item, {
          tentativa: item.tentativas + 1,
          // Itens anteriores que NÃO vão chegar ao servidor antes deste: os que
          // falharam e os bloqueados por um que falhou (com o `itemId` de cada efeito).
          efeitosDeFalhosAnteriores: async () => {
            const fila = await armazem.listarPorSeq();
            const bloqueados = calcularBloqueios(fila);
            return fila
              .filter((outro) => outro.seq < item.seq && (outro.estado === 'falhou' || bloqueados.has(outro.id)))
              .flatMap((outro) => efeitosDe(outro).map((e) => ({ ...e, itemId: outro.id })));
          },
        });
      } catch (erro) {
        const classe = classificarErroOutbox(erro);
        const erroDoItem: ErroDoItem = montarErroDoItem(erro, classe, agora());
        if (classe === 'sem-rede' || classe === 'sem-sessao') {
          // Adia sem contar tentativa e segura a fila até a próxima oportunidade.
          await armazem.atualizar(item.id, { estado: 'pendente', erro: erroDoItem });
          notificar();
          return { enviados: enviados.size, parou: true };
        }
        if (classe === 'temporario') {
          const tentativas = item.tentativas + 1;
          if (tentativas >= maxTentativasTemporario) {
            // Estourou o teto: vira "com problema" (mantém `tentativas`) e a fila segue.
            await armazem.atualizar(item.id, {
              estado: 'falhou',
              tentativas,
              proximaTentativa: 0,
              erro: {
                ...erroDoItem,
                // Erro de rede nem conta tentativa: aqui o servidor/execução falhou. Mantém o motivo real.
                mensagem: `Não foi possível enviar depois de ${tentativas} tentativas. Último motivo: ${erroDoItem.mensagem}`,
              },
            });
            // Falhou de vez: o efeito (e o dos que ficaram bloqueados por ele) sai (#36).
            await desfazerDoFalhoEDependentes(item);
            travados.add(item.id);
            notificar();
            continue;
          }
          const proximaTentativa = agora() + atrasoDeBackoff(tentativas, aleatorio);
          await armazem.atualizar(item.id, {
            estado: 'pendente',
            tentativas,
            proximaTentativa,
            erro: erroDoItem,
          });
          agendarAcordar(proximaTentativa);
          notificar();
          return { enviados: enviados.size, parou: true };
        }
        // Permanente: vai para "Pendências com problema" e os outros seguem.
        await armazem.atualizar(item.id, { estado: 'falhou', erro: erroDoItem });
        // O que falhou de vez não é verdade: devolve cabeças/pasto/estoque.
        // "Tentar de novo" e "corrigir" reaplicam; o payload fica na fila.
        await desfazerDoFalhoEDependentes(item);
        travados.add(item.id);
        notificar();
        continue;
      }

      await armazem.remover(item.id);
      enviados.add(item.id);
      await comBanco(item, (banco) => confirmarEfeitos(banco, item.id, efeitosDe(item)), 'confirmar');
      notificar();
    }
    return { enviados: enviados.size, parou: false };
  }

  async function passe(): Promise<void> {
    let total = 0;
    try {
      for (;;) {
        if (!(await ambiente.temInternet())) break;
        if (!(await ambiente.sessaoPronta())) break;
        // Ninguém logado (ou troca de usuário em andamento): a fila fica parada.
        if (escopar && !quemEstaLogado()?.usuarioId) break;
        const r = await rodada();
        total += r.enviados;
        // Mais uma rodada só se algo subiu (pode ter chegado item novo no meio).
        if (r.parou || r.enviados === 0) break;
      }
    } finally {
      if (total > 0) {
        try {
          janela?.dispatchEvent?.(
            new CustomEvent(EVENTO_DADOS_ENVIADOS, { detail: { enviados: total } }),
          );
        } catch (erro) {
          avisar('falha ao disparar o evento de dados enviados', erro);
        }
      }
    }
  }

  function processarAgora(): Promise<void> {
    if (execucao) {
      pedirDeNovo = true;
      return execucao;
    }
    execucao = (async () => {
      try {
        await inicio;
        do {
          pedirDeNovo = false;
          await trava.tentar(passe);
        } while (pedirDeNovo);
      } catch (erro) {
        avisar('falha ao processar a fila', erro);
      } finally {
        execucao = null;
      }
    })();
    return execucao;
  }

  // ── Ações do usuário ──

  async function obterOuFalhar(id: string): Promise<ItemOutbox> {
    const item = await armazem.obter(id);
    // Item de outra pessoa/fazenda: é como se não existisse (não vaza nem altera).
    if (!item || !doEscopoAtual(item)) throw new Error('Lançamento não encontrado na fila de envio.');
    return item;
  }

  async function tentarDeNovo(id: string): Promise<void> {
    // Até 3 leituras: se outra aba corrige o item entre a leitura e a marca
    // (`alterado`), refaz sobre o payload novo; nunca reaplica o efeito do velho.
    for (let leitura = 0; leitura < 3; leitura++) {
      const item = await obterOuFalhar(id);
      if (item.estado === 'enviando') return;
      // CAS e reaplicação do efeito no MESMO passo: se outra aba enviar/remover a raiz entre as
      // duas coisas, a transação (quando fila e efeitos estão no mesmo banco) as serializa.
      const passo = async (estrito: boolean): Promise<ResultadoCas> => {
        const r = await armazem.atualizarSeNaoEnviando(
          id,
          { estado: 'pendente', tentativas: 0, proximaTentativa: 0, erro: undefined },
          { payload: item.payload },
        );
        // #36: item que falhou teve o efeito otimista desfeito (e o dos dependentes);
        // ao tentar de novo eles voltam, os que ainda não estiverem bloqueados por outra raiz.
        // Sempre que o CAS dá `ok` (não pelo estado lido antes: outra aba pode tê-lo mudado);
        // é idempotente (`_pendentes`) e `aplicarOsAtivos` já pula os inativos.
        if (r === 'ok') {
          await aplicarOsAtivos(itemEDependentes(await armazem.listarPorSeq(), id), estrito);
        }
        return r;
      };
      let resultado: ResultadoCas;
      if (temTransacaoUnica()) {
        try {
          resultado = await armazem.transacaoComEfeitos!(() => passo(true));
        } catch (erro) {
          avisar('falha ao tentar de novo (transação revertida)', erro);
          throw new Error('Não foi possível reativar o lançamento no aparelho. Nada foi alterado; tente de novo.');
        }
      } else {
        resultado = await passo(false);
      }
      if (resultado === 'alterado') continue;
      if (resultado !== 'ok') return; // subiu em outra aba (ou sumiu): nada a refazer
      notificar();
      void processarAgora();
      return;
    }
  }

  async function corrigir(id: string, payload: unknown): Promise<void> {
    const item = await obterOuFalhar(id);
    const executor = executores.get(item.tipo);
    if (!executor?.validarCorrecao) {
      throw new ErroCorrecaoInvalida('Este lançamento não pode ser editado. Descarte e lance de novo.');
    }
    if (item.estado === 'enviando') {
      throw new ErroCorrecaoInvalida('Este lançamento está sendo enviado agora. Tente de novo em instantes.');
    }
    const problema = executor.validarCorrecao(payload);
    if (problema) throw new ErroCorrecaoInvalida(problema);

    const { cria, usa } = criaEUsa(item.tipo, payload);
    const gravarPayload = () =>
      armazem.transacao(async () => {
        const fila = await armazem.listarPorSeq();
        const anteriores = fila.filter((i) => i.seq < item.seq);
        const explicitas = dependenciasExplicitasAtuais(item, fila, anteriores);
        const dependeDe = semVazios([
          ...(explicitas ?? []),
          ...dependenciasAutomaticas(anteriores, usa, item.id),
        ]);
        return armazem.atualizarSeNaoEnviando(
          id,
          {
            payload,
            cria,
            usa,
            dependeDe,
            dependeDeExplicito: explicitas,
            estado: 'pendente',
            tentativas: 0,
            proximaTentativa: 0,
            erro: undefined,
          },
          { payload: item.payload },
        );
      });
    const semEfeito = inativosDe(await armazem.listarPorSeq());
    const avisoDeResultado = (resultado: ResultadoCas) => {
      if (resultado === 'alterado') {
        throw new ErroCorrecaoInvalida('Este lançamento foi alterado em outra aba. Abra de novo e corrija.');
      }
      if (resultado === 'enviando') {
        throw new ErroCorrecaoInvalida('Este lançamento está sendo enviado agora. Tente de novo em instantes.');
      }
      if (resultado === 'ausente') throw new Error('Lançamento não encontrado na fila de envio.');
    };

    if (temTransacaoUnica()) {
      // Fila e efeitos no mesmo banco (#57, proposta 2): uma transação só. Gravar o
      // payload novo, desfazer o efeito antigo e aplicar o novo andam juntos; se
      // qualquer passo falhar, TUDO volta (payload antigo + efeito antigo).
      let resultado: ResultadoCas;
      try {
        resultado = await armazem.transacaoComEfeitos!(async () => {
          const r = await gravarPayload();
          if (r !== 'ok') return r;
          const efeitosAntigos = efeitosDe(item);
          await comBancoOuFalhar(item, (banco) => desfazerEfeitos(banco, item.id, efeitosAntigos), 'desfazer');
          // O item (e quem depende dele) volta a contar, se nenhuma raiz falha o bloqueia.
          await aplicarOsAtivos(itemEDependentes(await armazem.listarPorSeq(), id), true);
          return r;
        });
      } catch (erro) {
        avisar('falha ao corrigir (transação revertida)', erro);
        throw new ErroCorrecaoInvalida(MSG_FALHA_CORRIGIR);
      }
      avisoDeResultado(resultado);
      notificar();
      void processarAgora();
      return;
    }

    // Sem transação única (testes com bancos separados): o armazém é a fonte de
    // verdade e vem primeiro (#56 × #57):
    // 1) CAS grava o payload novo (confirmado, e só se ninguém enviou/alterou);
    // 2) desfaz o efeito antigo; se falhar, o item volta ao estado anterior e o
    //    efeito já desfeito é refeito: nada fica pela metade.
    const resultado = await gravarPayload();
    avisoDeResultado(resultado);
    try {
      await desfazerTudoOuReverter(item, !semEfeito.has(item.id));
    } catch {
      // Devolve o item ao que era antes da correção (só se ninguém mexeu nele desde então).
      let volta: ResultadoCas | 'erro' = 'erro';
      try {
        volta = await armazem.atualizarSeNaoEnviando(
          id,
          {
            payload: item.payload,
            cria: item.cria,
            usa: item.usa,
            dependeDe: item.dependeDe,
            dependeDeExplicito: item.dependeDeExplicito,
            estado: item.estado,
            tentativas: item.tentativas,
            proximaTentativa: item.proximaTentativa,
            erro: item.erro,
          },
          { payload },
        );
      } catch (erro) {
        avisar('falha ao devolver o item ao estado anterior depois de desfazer falho', erro);
      }
      // Só diz "tente de novo" se nada mudou de fato (item restaurado).
      if (volta === 'ok') throw new ErroCorrecaoInvalida(MSG_FALHA_DESFAZER);
      if (volta === 'ausente') {
        throw new ErroCorrecaoInvalida('Este lançamento saiu da fila de envio enquanto você o corrigia.');
      }
      throw new ErroCorrecaoInvalida(
        'Não foi possível desfazer o lançamento antigo no aparelho e a correção já ficou salva na fila' +
          (volta === 'enviando' ? ' (está sendo enviada agora)' : '') +
          '. Não tente corrigir de novo; confira os dados do lote depois do envio.',
      );
    }
    await aplicarOsAtivos(itemEDependentes(await armazem.listarPorSeq(), id));
    notificar();
    void processarAgora();
  }

  async function descartar(id: string): Promise<{ descartados: string[] }> {
    // Só o dono descarta (item de outro escopo é tratado como inexistente).
    await obterOuFalhar(id);
    if (temTransacaoUnica()) {
      // Fila e efeitos no mesmo banco (#57, proposta 2): remover os itens e desfazer
      // os efeitos numa transação só. Falhou o desfazer (ou o app caiu no meio):
      // nada foi removido e nenhum efeito ficou pela metade.
      let achado: Awaited<ReturnType<ArmazemOutbox['removerComDependentesSeNenhumEnviando']>>;
      try {
        achado = await armazem.transacaoComEfeitos!(async () => {
          const r = await armazem.removerComDependentesSeNenhumEnviando(id);
          if (r.resultado !== 'ok') return r;
          for (const item of [...r.removidos].reverse()) {
            const efeitos = efeitosDe(item);
            await comBancoOuFalhar(item, (banco) => desfazerEfeitos(banco, item.id, efeitos), 'desfazer');
          }
          return r;
        });
      } catch (erro) {
        avisar('falha ao descartar (transação revertida)', erro);
        notificar();
        throw new Error(MSG_FALHA_DESFAZER);
      }
      if (achado.resultado === 'ausente') return { descartados: [] };
      if (achado.resultado === 'enviando') {
        throw new Error('Um destes lançamentos está sendo enviado agora. Tente de novo em instantes.');
      }
      notificar();
      return { descartados: achado.removidos.map((i) => i.id) };
    }

    // Sem transação única (testes com bancos separados). O armazém remove
    // PRIMEIRO, atomicamente: recalcula os dependentes sobre a fila ATUAL e só
    // remove se nenhum alvo está `enviando` (CAS, #56). Com a remoção confirmada,
    // os efeitos são desfeitos; se o desfazer falhar, os itens removidos são
    // RECRIADOS (mesmos `id`/`seq`) e os efeitos já desfeitos, refeitos (#57).
    const semEfeito = inativosDe(await armazem.listarPorSeq());
    const { resultado, removidos } = await armazem.removerComDependentesSeNenhumEnviando(id);
    if (resultado === 'ausente') return { descartados: [] };
    if (resultado === 'enviando') {
      throw new Error('Um destes lançamentos está sendo enviado agora. Tente de novo em instantes.');
    }
    const desfeitos: ItemOutbox[] = [];
    for (const item of [...removidos].reverse()) {
      try {
        await desfazerTudoOuReverter(item, !semEfeito.has(item.id));
        desfeitos.push(item);
      } catch {
        // Recria os itens primeiro (é o que não pode se perder), depois refaz os efeitos já desfeitos.
        let recriados = true;
        try {
          await armazem.transacao(async () => {
            for (const r of removidos) await armazem.inserirSeAusente(r);
          });
        } catch (erro) {
          recriados = false;
          avisar('falha ao recriar os itens depois de desfazer falho', erro);
        }
        for (const feito of [...desfeitos].reverse()) {
          if (semEfeito.has(feito.id)) continue; // efeito dele não estava aplicado
          await comBanco(feito, (banco) => aplicarEfeitos(banco, feito.id, efeitosDe(feito)), 'reaplicar');
        }
        notificar();
        if (!recriados) {
          // Verdade: os lançamentos saíram da fila e não voltaram; tentar de novo não os traz de volta.
          throw new Error(
            'Os lançamentos foram removidos da fila, mas não foi possível desfazê-los no aparelho nem restaurá-los. ' +
              'Atualize os dados do aparelho e confira o lote.',
          );
        }
        throw new Error(MSG_FALHA_DESFAZER);
      }
    }
    notificar();
    return { descartados: removidos.map((i) => i.id) };
  }

  // ── Recuperação e migração ──

  async function recuperarEnviando(): Promise<void> {
    // Com a trava: se outra aba está enviando agora, o `enviando` é legítimo.
    await trava.tentar(async () => {
      const itens = await armazem.listarPorSeq();
      for (const item of itens) {
        if (item.estado === 'enviando') await armazem.atualizar(item.id, { estado: 'pendente' });
      }
    });
  }

  async function migrar(): Promise<void> {
    if (!migradores.length) return;
    const lidos: Array<{ item: ItemMigrado; ordem: number }> = [];
    let houveErro = false;
    for (const migrador of migradores) {
      try {
        for (const item of await migrador.ler()) lidos.push({ item, ordem: lidos.length });
      } catch (erro) {
        houveErro = true;
        avisar(`não foi possível ler a fila antiga "${migrador.nome}"`, erro);
      }
    }
    lidos.sort((a, b) => a.item.criadoEm - b.item.criadoEm || a.ordem - b.ordem);

    const inseridos: ItemOutbox[] = [];
    try {
      await armazem.transacao(async () => {
        inseridos.length = 0;
        const jaMigrados = new Set((await armazem.getMeta<string[]>(CHAVE_MIGRADOS)) ?? []);
        const fila = await armazem.listarPorSeq();
        const naFila = new Set(fila.map((i) => i.id));
        for (const { item: antigo } of lidos) {
          if (jaMigrados.has(antigo.id) || naFila.has(antigo.id)) {
            jaMigrados.add(antigo.id);
            continue;
          }
          const { cria, usa } = criaEUsa(antigo.tipo, antigo.payload);
          const dependeDe = semVazios([
            ...(antigo.dependeDe ?? []).filter((d) => naFila.has(d)),
            ...dependenciasAutomaticas(fila, usa, antigo.id),
          ]);
          const item: ItemOutbox = {
            id: antigo.id,
            seq: await armazem.proximoSeq(),
            tipo: antigo.tipo,
            payload: antigo.payload,
            estado: antigo.falhou ? 'falhou' : 'pendente',
            tentativas: 0,
            proximaTentativa: 0,
            criadoEm: antigo.criadoEm,
          };
          if (antigo.falhou) {
            item.erro = { classe: 'permanente', mensagem: antigo.falhou.mensagem, em: agora() };
            if (antigo.falhou.codigo) item.erro.codigo = antigo.falhou.codigo;
          }
          if (dependeDe) item.dependeDe = dependeDe;
          const explicitas = semVazios((antigo.dependeDe ?? []).filter((d) => naFila.has(d)));
          if (explicitas) item.dependeDeExplicito = explicitas;
          if (antigo.usuarioId) item.usuarioId = antigo.usuarioId;
          if (antigo.farmId) item.farmId = antigo.farmId;
          if (cria) item.cria = cria;
          if (usa) item.usa = usa;
          if (await armazem.inserirSeAusente(item)) {
            inseridos.push(item);
            fila.push(item);
            naFila.add(item.id);
          }
          jaMigrados.add(antigo.id);
        }
        await armazem.setMeta(CHAVE_MIGRADOS, [...jaMigrados]);
      });
    } catch (erro) {
      houveErro = true;
      inseridos.length = 0;
      avisar('falha ao gravar os itens migrados', erro);
    }

    await aplicarOsAtivos(inseridos);
    if (inseridos.length) notificar();

    // Só apaga as filas antigas se TUDO foi lido e gravado.
    if (houveErro) return;
    for (const migrador of migradores) {
      try {
        await migrador.limpar();
      } catch (erro) {
        avisar(`não foi possível limpar a fila antiga "${migrador.nome}"`, erro);
      }
    }
  }

  // ── Ciclo de vida ──

  function instalarDisparos(): () => void {
    const aoFicarOnline = () => void processarAgora();
    const aoMudarVisibilidade = () => {
      if (documento?.visibilityState === 'visible') void processarAgora();
    };
    janela?.addEventListener('online', aoFicarOnline);
    documento?.addEventListener('visibilitychange', aoMudarVisibilidade);
    const intervalo = setInterval(() => {
      if (!documento || documento.visibilityState === 'visible') void processarAgora();
    }, intervaloMs);
    return () => {
      janela?.removeEventListener('online', aoFicarOnline);
      documento?.removeEventListener('visibilitychange', aoMudarVisibilidade);
      clearInterval(intervalo);
    };
  }

  function parar() {
    if (!iniciada) return;
    iniciada = false;
    pararDisparos?.();
    pararDisparos = null;
    if (timerAcordar) clearTimeout(timerAcordar);
    timerAcordar = null;
    fecharCanal();
  }

  function iniciar(): () => void {
    if (iniciada) return parar;
    iniciada = true;
    inicioConcluido = false;
    abrirCanal();
    inicio = (async () => {
      try {
        await recuperarEnviando();
      } catch (erro) {
        avisar('falha ao recuperar itens em envio', erro);
      }
      try {
        await migrar();
      } catch (erro) {
        avisar('falha ao migrar as filas antigas', erro);
      }
      inicioConcluido = true;
    })();
    pararDisparos = instalarDisparos();
    notificar();
    void processarAgora();
    return parar;
  }

  // ── Objeto público ──

  return {
    enfileirar,
    contarPendencias,
    listarPendencias,
    tentarDeNovo,
    corrigir,
    descartar,
    exportarPendencias,
    assinarPendencias(fn) {
      assinantes.add(fn);
      // Valor inicial para a tela não começar vazia.
      agendarNotificacao();
      return () => {
        assinantes.delete(fn);
      };
    },
    processarAgora,
    iniciar,
    pronto: () => inicio,
    registrarExecutores(lista) {
      for (const e of lista) executores.set(e.tipo, e);
    },
    registrarMigradores(lista) {
      for (const m of lista) if (!migradores.includes(m)) migradores.push(m);
    },
    efeitosPendentes,
    async aplicarVisaoOtimista(lotes) {
      return calcularVisaoOtimista(lotes, await efeitosPendentes());
    },
    async pastosAbastecidosPendentes(data) {
      return calcularPastosAbastecidos(await efeitosPendentes(), data);
    },
    definirBancoLocal(banco) {
      bancoLocal = banco;
    },
    definirIdentidade(fn) {
      if (fn) escopar = true;
      // Depois de escopada, "sem identidade" é "ninguém logado", nunca "sem escopo".
      identidade = fn ?? (escopar ? () => null : null);
      // O contador/tela passam a mostrar a fila do novo dono; o dono novo envia a dele.
      agendarNotificacao();
      if (iniciada && fn) void processarAgora();
    },
    async contarItensSemDono() {
      return (await armazem.listarPorSeq()).filter((i) => !i.usuarioId).length;
    },
    async adotarItensSemDono() {
      const logado = quemEstaLogado();
      if (!logado?.usuarioId) return 0;
      let adotados = 0;
      await armazem.transacao(async () => {
        for (const item of await armazem.listarPorSeq()) {
          if (item.usuarioId) continue;
          // Item gravado com outra fazenda continua sendo daquela fazenda.
          if (item.farmId && item.farmId !== logado.farmId) continue;
          const mudancas: Partial<ItemOutbox> = { usuarioId: logado.usuarioId };
          if (!item.farmId && logado.farmId) mudancas.farmId = logado.farmId;
          await armazem.atualizar(item.id, mudancas);
          adotados++;
        }
      });
      if (adotados > 0) {
        notificar();
        void processarAgora();
      }
      return adotados;
    },
    async reaplicarEfeitosPendentes(banco, itens) {
      const todos = itens ?? (await filaDoEscopo());
      // Itens `falhou` não são reaplicados (voltam só em "Tentar de novo"/"corrigir").
      // Nem os bloqueados por um item que falhou (#36). Bloqueio vem da fila toda.
      const inativos = inativosDe(await armazem.listarPorSeq());
      const lista = [...todos].filter((item) => !inativos.has(item.id)).sort((a, b) => a.seq - b.seq);
      // Autocorreção: item inativo (falhou/bloqueado) cujo efeito ficou gravado porque o
      // desfazer falhou na hora sai agora. Idempotente: sem marca em `_pendentes` é no-op.
      const aDesfazer = [...todos].filter((item) => inativos.has(item.id)).sort((a, b) => b.seq - a.seq);
      for (const item of aDesfazer) {
        const alvo = banco ?? bancoDo(item);
        if (alvo) await comBanco(item, () => desfazerEfeitos(alvo, item.id, efeitosDe(item)), 'desfazer');
      }
      if (banco) {
        // #57: marca de item que não existe mais na fila (queda de versões antigas) sai.
        if (inicioConcluido) await limparPendentesOrfaos(banco, new Set(todos.map((i) => i.id)));
        await reaplicarEfeitos(
          banco,
          lista.flatMap((item) => efeitosDe(item).map((e) => ({ ...e, itemId: item.id }))),
        );
        return;
      }
      for (const item of lista) {
        const alvo = bancoDo(item);
        if (alvo) await reaplicarEfeitos(alvo, efeitosDe(item).map((e) => ({ ...e, itemId: item.id })));
      }
    },
    migrar,
    recuperarEnviando,
  };
}
