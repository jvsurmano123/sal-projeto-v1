import { get, set, update, del } from 'idb-keyval';
import { toast } from 'sonner';

// ─── Events ────────────────────────────────────────────────────────────────

export const SYNC_EVENTS = {
  QUEUED: 'sync:queued',
  STATUS_CHANGE: 'sync:status-change',
  COMPLETED: 'sync:completed',
  /** A fila de falhas de algum engine mudou (item entrou, voltou para a fila ou foi descartado). */
  FAILURES_CHANGED: 'sync:failures-changed',
} as const;

// Also dispatch legacy names for backward compat until all listeners migrate
const LEGACY_EVENTS = {
  queued: 'sync-queued',
  statusChange: 'sync-status-change',
  completed: 'sync-completed',
} as const;

export interface SyncQueueStatus {
  total: number;
  ready: number;
  inBackoff: number;
  /**
   * Itens que já passaram de `maxRetries` tentativas. Eles NÃO ficam congelados:
   * continuam sendo reenviados com o intervalo máximo (`maxRetryMs`).
   */
  maxRetriesExceeded: number;
  oldestItem: { id: string; createdAt?: string } | null;
  /** Itens que falharam de vez e estão na fila de falhas (aguardando o usuário). */
  falhas?: number;
}

export interface SyncResult {
  synced: number;
  failed: number;
  total: number;
}

// ─── Base Sync Engine ──────────────────────────────────────────────────────

/** Por que um item foi adiado sem contar como tentativa. */
export type MotivoAdiamento = 'sem-sessao' | 'sem-rede';

export interface SyncEngineItem {
  id: string;
  retryCount?: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt?: string;
  /** Preenchido quando a última tentativa foi adiada por falta de sessão ou de rede. */
  adiadoPor?: MotivoAdiamento;
}

/** Item que falhou de vez (erro não-retryável). Fica guardado até o usuário decidir. */
export interface FalhaDeSync<T> {
  item: T;
  /** Motivo em pt-BR, pronto para mostrar ao usuário. */
  motivo: string;
  /** Mensagem original do erro (para suporte). */
  erroOriginal: string;
  /** Código do erro (Postgres/PostgREST/HTTP), quando houver. */
  codigo?: string;
  falhouEm: string;
}

export interface SyncEngineConfig {
  /** IndexedDB key for this queue */
  storageKey: string;
  /**
   * A partir de quantas tentativas o intervalo entre reenvios para de crescer
   * e fica no teto (`maxRetryMs`). O item NUNCA é congelado nem descartado
   * por excesso de tentativas.
   */
  maxRetries?: number;
  /** Base retry delay in ms (doubled each attempt) */
  baseRetryMs?: number;
  /** Maximum retry delay cap in ms (1h default) */
  maxRetryMs?: number;
  /** Maximum queue size */
  maxQueueSize?: number;
  /** Error codes that are NOT retryable (e.g. 4xx, validation) */
  nonRetryableErrorPatterns?: RegExp[];
  /** If true, runs initial sync on construction (when online) */
  initialSyncOnLoad?: boolean;
  /** Nome do tipo de registro, usado nas mensagens ao usuário (ex.: 'abastecimento'). */
  rotulo?: string;
}

// ─── Classificação de erros ────────────────────────────────────────────────

export type ClasseDeErro = 'sem-sessao' | 'sem-rede' | 'permanente' | 'temporario';

interface DadosDoErro {
  mensagem: string;
  codigo?: string;
  status?: number;
}

/** Extrai mensagem/código/status de Error, PostgrestError (objeto simples) ou string. */
export function extrairDadosDoErro(error: unknown): DadosDoErro {
  if (typeof error === 'string') return { mensagem: error };
  if (error && typeof error === 'object') {
    const e = error as { message?: unknown; code?: unknown; status?: unknown };
    const mensagem =
      typeof e.message === 'string' && e.message
        ? e.message
        : error instanceof Error
          ? error.message
          : safeStringify(error);
    const codigo =
      typeof e.code === 'string' || typeof e.code === 'number'
        ? String(e.code)
        : undefined;
    const status = typeof e.status === 'number' ? e.status : undefined;
    return { mensagem, codigo, status };
  }
  return { mensagem: String(error) };
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

const PADROES_SEM_SESSAO = [/sem sess[aã]o ativa/i, /jwt expired/i, /invalid jwt/i, /refresh token/i];
const CODIGOS_SEM_SESSAO = new Set(['PGRST301', 'PGRST302', 'PGRST303']);
const PADROES_SEM_REDE = [
  /failed to fetch/i,
  /networkerror/i,
  /network request failed/i,
  /load failed/i,
  /fetch failed/i,
  /err_internet_disconnected/i,
  /err_network/i,
];
/** RLS/permissão: não adianta repetir, mas também não pode sumir sem aviso. */
const PADROES_PERMISSAO = [/row-level security/i, /permission denied/i, /insufficient_privilege/i];
const CODIGOS_PERMANENTES = new Set([
  '42501', // insufficient_privilege (RLS)
  '23502', // not_null_violation
  '23503', // foreign_key_violation
  '23514', // check_violation
  '22P02', // invalid_text_representation
  '22007', // invalid_datetime_format
  '22003', // numeric_value_out_of_range
  'PGRST204', // coluna inexistente
]);

function estaOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * Classifica um erro de sincronização:
 * - `sem-sessao` / `sem-rede`: o item é adiado e a tentativa NÃO conta.
 * - `permanente`: vai para a fila de falhas (visível ao usuário).
 * - `temporario`: conta tentativa e entra em backoff (com teto, sem congelar).
 */
export function classificarErroDeSync(
  error: unknown,
  padroesNaoRetryaveis: RegExp[] = [],
): ClasseDeErro {
  const { mensagem, codigo, status } = extrairDadosDoErro(error);

  if (
    status === 401 ||
    (codigo && CODIGOS_SEM_SESSAO.has(codigo)) ||
    PADROES_SEM_SESSAO.some((p) => p.test(mensagem))
  ) {
    return 'sem-sessao';
  }

  if (estaOffline() || PADROES_SEM_REDE.some((p) => p.test(mensagem))) {
    return 'sem-rede';
  }

  if (status !== undefined && (status === 408 || status === 429 || status >= 500)) {
    return 'temporario';
  }

  if (
    status === 403 ||
    (codigo && CODIGOS_PERMANENTES.has(codigo)) ||
    PADROES_PERMISSAO.some((p) => p.test(mensagem))
  ) {
    return 'permanente';
  }

  const alvos = [mensagem, codigo, status !== undefined ? String(status) : undefined].filter(
    (v): v is string => !!v,
  );
  if (padroesNaoRetryaveis.some((p) => alvos.some((alvo) => p.test(alvo)))) {
    return 'permanente';
  }

  return 'temporario';
}

/** Traduz o erro para uma frase curta em pt-BR para a lista de falhas. */
export function motivoAmigavel(error: unknown): string {
  const { mensagem, codigo, status } = extrairDadosDoErro(error);
  if (codigo === '42501' || status === 403 || PADROES_PERMISSAO.some((p) => p.test(mensagem))) {
    return 'Sem permissão para gravar este registro. Confira se o usuário logado é quem fez o lançamento.';
  }
  if (codigo === '23503' || /foreign key/i.test(mensagem)) {
    return 'O registro aponta para um lote ou pasto que não existe mais.';
  }
  if (codigo === '23502' || /not-null/i.test(mensagem)) {
    return 'Faltam dados obrigatórios no registro.';
  }
  if (codigo === '23514' || /check constraint/i.test(mensagem)) {
    return 'O banco recusou os valores do registro.';
  }
  return mensagem || 'Erro desconhecido ao enviar.';
}

export abstract class SyncEngine<T extends SyncEngineItem> {
  protected readonly storageKey: string;
  protected readonly maxRetries: number;
  protected readonly baseRetryMs: number;
  protected readonly maxRetryMs: number;
  protected readonly maxQueueSize: number;
  protected readonly nonRetryableErrorPatterns: RegExp[];
  protected readonly rotulo: string;

  /** Promise-chain lock — fully atomic, no boolean race condition */
  private _lock: Promise<void> = Promise.resolve();

  private _debounceMs = 500;

  /** Um único timer de reenvio por engine (evita timers acumulados). */
  private _retryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(config: SyncEngineConfig) {
    this.storageKey = config.storageKey;
    this.maxRetries = config.maxRetries ?? 5;
    this.baseRetryMs = config.baseRetryMs ?? 30000;
    this.maxRetryMs = config.maxRetryMs ?? 3_600_000; // 1h
    this.maxQueueSize = config.maxQueueSize ?? 200;
    this.rotulo = config.rotulo ?? 'registro';
    this.nonRetryableErrorPatterns = config.nonRetryableErrorPatterns ?? [
      /^4\d\d$/,             // 4xx HTTP
      /violates foreign key/,
      /violates not-null/,
      /violates check constraint/,
      /validation.*fail/i,
      /não permitido/i,
      /já registrado/i,
    ];

    // Initial sync on load (not just on online event)
    if (config.initialSyncOnLoad !== false) {
      // Defer to next microtask so constructor doesn't throw
      queueMicrotask(() => {
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          this.processQueue().catch(() => {});
        }
      });
    }
  }

  // ─── Promise-chain lock (atomic) ──────────────────────────────────────────

  protected async acquireLock<U>(fn: () => Promise<U>): Promise<U> {
    const result = this._lock.then(fn).finally(() => {});
    // Chain: next acquire waits for this one. .catch() swallows so chain stays alive.
    this._lock = (result as unknown as Promise<void>).catch(() => {});
    return result;
  }

  // ─── IndexedDB CRUD ──────────────────────────────────────────────────────

  async getQueue(): Promise<T[]> {
    try {
      const val = await get<T[]>(this.storageKey);
      return Array.isArray(val) ? val : [];
    } catch {
      return [];
    }
  }

  protected async persistQueue(queue: T[]): Promise<void> {
    await update(this.storageKey, () => queue);
  }

  async addItem(item: T, antiDuplicateFields?: (keyof T)[]): Promise<string> {
    const queue = await this.getQueue();

    // Anti-duplication check
    if (antiDuplicateFields && antiDuplicateFields.length > 0) {
      const now = Date.now();
      const duplicate = queue.find((existing) => {
        const matchesFields = antiDuplicateFields!.every(
          (field) => existing[field] === item[field],
        );
        if (!matchesFields) return false;
        const createdAt = existing.createdAt
          ? new Date(existing.createdAt).getTime()
          : 0;
        return now - createdAt < 10000; // 10s window
      });
      if (duplicate) return duplicate.id;
    }

    if (queue.length >= this.maxQueueSize) {
      throw new Error(
        `Fila de sincronização cheia (${this.maxQueueSize} itens). Sincronize antes de adicionar mais.`,
      );
    }

    const id = item.id || crypto.randomUUID();
    const newItem: T = {
      ...item,
      id,
      retryCount: 0,
      lastAttempt: undefined,
      syncError: undefined,
      adiadoPor: undefined,
      createdAt: new Date().toISOString(),
    } as unknown as T;

    try {
      await update(this.storageKey, (val: unknown) => {
        const current = Array.isArray(val) ? (val as T[]) : [];
        if (current.some((v: T) => v.id === id)) return current;
        return [...current, newItem];
      });
      this.dispatchQueued(id);
      return id;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'QuotaExceededError') {
        throw new Error('Armazenamento local cheio. Sincronize registros pendentes.');
      }
      throw err;
    }
  }

  async removeItem(id: string): Promise<void> {
    await update(this.storageKey, (val: unknown) => {
      const queue = Array.isArray(val) ? (val as T[]) : [];
      return queue.filter((item: T) => item.id !== id);
    });
  }

  async updateItem(id: string, patch: Partial<T>): Promise<void> {
    await update(this.storageKey, (val: unknown) => {
      const queue = Array.isArray(val) ? (val as T[]) : [];
      return queue.map((item: T) =>
        item.id === id ? { ...item, ...patch } : item,
      );
    });
  }

  async clearQueue(): Promise<void> {
    await del(this.storageKey);
    this.dispatchCompleted({ synced: 0, failed: 0, total: 0 });
  }

  // ─── Fila de falhas (erros não-retryáveis) ────────────────────────────────

  private getFailuresKey(): string {
    return `${this.storageKey}_falhas`;
  }

  /** Itens que falharam de vez, do mais recente para o mais antigo. */
  async getFailedItems(): Promise<FalhaDeSync<T>[]> {
    try {
      const val = await get<FalhaDeSync<T>[]>(this.getFailuresKey());
      return Array.isArray(val) ? val : [];
    } catch {
      return [];
    }
  }

  async getFailedCount(): Promise<number> {
    return (await this.getFailedItems()).length;
  }

  /** Devolve um item da fila de falhas para a fila de envio e tenta enviar. */
  async retryFailedItem(id: string): Promise<SyncResult | null> {
    let falha: FalhaDeSync<T> | undefined;
    await update(this.getFailuresKey(), (val: unknown) => {
      const lista = Array.isArray(val) ? (val as FalhaDeSync<T>[]) : [];
      falha = lista.find((f) => f.item.id === id);
      return lista.filter((f) => f.item.id !== id);
    });
    if (!falha) return null;

    const item = {
      ...falha.item,
      retryCount: 0,
      lastAttempt: undefined,
      syncError: undefined,
      adiadoPor: undefined,
    } as T;
    await update(this.storageKey, (val: unknown) => {
      const current = Array.isArray(val) ? (val as T[]) : [];
      if (current.some((v) => v.id === id)) return current;
      return [...current, item];
    });
    this.dispatchFailuresChanged();
    this.dispatchQueued(id);

    if (estaOffline()) return null;
    return this.processQueue();
  }

  /** Remove de vez um item da fila de falhas (decisão do usuário). */
  async discardFailedItem(id: string): Promise<void> {
    await update(this.getFailuresKey(), (val: unknown) => {
      const lista = Array.isArray(val) ? (val as FalhaDeSync<T>[]) : [];
      return lista.filter((f) => f.item.id !== id);
    });
    this.dispatchFailuresChanged();
  }

  private async moverParaFalhas(item: T, error: unknown): Promise<FalhaDeSync<T>> {
    const { mensagem, codigo } = extrairDadosDoErro(error);
    const falha: FalhaDeSync<T> = {
      item: { ...item, syncError: mensagem },
      motivo: motivoAmigavel(error),
      erroOriginal: mensagem,
      codigo,
      falhouEm: new Date().toISOString(),
    };
    // Grava na fila de falhas ANTES de tirar da fila de envio: se o app
    // fechar no meio, o pior caso é o item aparecer nas duas (e o envio é idempotente).
    await update(this.getFailuresKey(), (val: unknown) => {
      const lista = Array.isArray(val) ? (val as FalhaDeSync<T>[]) : [];
      return [falha, ...lista.filter((f) => f.item.id !== item.id)];
    });
    await this.removeItem(item.id);
    this.dispatchFailuresChanged();
    return falha;
  }

  /**
   * Gancho opcional para subclasses (ex.: registrar em `sync_logs`).
   * É chamado sem bloquear a fila; erros aqui são ignorados.
   */
  protected async onPermanentFailure(falha: FalhaDeSync<T>): Promise<void> {
    void falha;
  }

  /** Aviso ao usuário quando um item vai para a fila de falhas. Subclasses podem trocar o texto. */
  protected avisarFalha(falha: FalhaDeSync<T>): void {
    try {
      toast.error(`Não foi possível enviar um ${this.rotulo}`, {
        id: `sync-falha-${falha.item.id}`,
        description: `${falha.motivo} Ele ficou guardado na lista de falhas do Modo Campo.`,
        duration: 10000,
      });
    } catch {
      /* sem UI (testes/SW) */
    }
  }

  private async tratarFalhaPermanente(item: T, err: unknown): Promise<void> {
    const falha = await this.moverParaFalhas(item, err);
    this.dispatchCompleted({
      synced: 0,
      failed: 1,
      total: 1,
      failedItem: item.id,
      permanent: true,
      error: falha.erroOriginal,
    });
    this.avisarFalha(falha);
    this.onPermanentFailure(falha).catch(() => {});
    console.warn(
      `[SyncEngine] Falha definitiva em ${item.id}: ${falha.erroOriginal}. Movido para a fila de falhas.`,
    );
  }

  // ─── Backup / recovery ──────────────────────────────────────────────────

  /**
   * Recover items from a backup snapshot taken before processQueue() ran.
   * Only restores items that are not already present in the current queue
   * nor in the failure queue.
   * Only considers backups less than 1 hour old.
   * @returns Number of items restored
   */
  async recoverFromBackup(): Promise<number> {
    try {
      const backup = await get<{ snapshot: T[]; timestamp: number } | undefined>(
        `${this.storageKey}_backup`,
      );
      if (!backup) return 0;

      const age = Date.now() - backup.timestamp;
      if (age > 3_600_000) {
        // Older than 1h — discard stale backup
        await del(`${this.storageKey}_backup`);
        return 0;
      }

      const current = await this.getQueue();
      const falhas = await this.getFailedItems();
      const knownIds = new Set([
        ...current.map((i) => i.id),
        ...falhas.map((f) => f.item.id),
      ]);
      const toRestore = backup.snapshot.filter((item) => !knownIds.has(item.id));

      if (toRestore.length === 0) return 0;

      // Merge restored items into current queue
      const merged = [...current, ...toRestore];
      await this.persistQueue(merged);

      return toRestore.length;
    } catch {
      return 0;
    }
  }

  async hasBackup(): Promise<boolean> {
    try {
      const backup = await get<unknown>(`${this.storageKey}_backup`);
      return backup !== undefined && backup !== null;
    } catch {
      return false;
    }
  }

  async getPendingCount(): Promise<number> {
    const q = await this.getQueue();
    return q.length;
  }

  // ─── Retry logic ─────────────────────────────────────────────────────────

  /**
   * Backoff exponencial com jitter simétrico: base × 2^tentativa × [0.75, 1.25],
   * limitado a `maxRetryMs`. Depois de muitas tentativas o intervalo fica no teto
   * (ex.: 1h) — o item continua sendo reenviado, nunca congela.
   */
  protected getRetryDelay(retryCount: number): number {
    const exp = Math.min(Math.max(retryCount, 0), 30);
    const baseDelay = this.baseRetryMs * Math.pow(2, exp);
    // Symmetric jitter: ±25%
    const halfJitter = baseDelay * 0.25;
    const jitter = halfJitter * (Math.random() * 2 - 1);
    return Math.min(baseDelay + jitter, this.maxRetryMs);
  }

  /** O item está fora da janela de backoff? (não existe mais limite de tentativas) */
  protected shouldRetry(item: T): boolean {
    if (item.lastAttempt && (item.retryCount ?? 0) > 0) {
      const elapsed = Date.now() - new Date(item.lastAttempt).getTime();
      const delay = this.getRetryDelay((item.retryCount ?? 1) - 1);
      if (elapsed < delay) return false;
    }
    return true;
  }

  protected isNonRetryableError(error: unknown): boolean {
    return classificarErroDeSync(error, this.nonRetryableErrorPatterns) === 'permanente';
  }

  // ─── Backoff schedule persistence in IndexedDB ────────────────────────────

  private getScheduleKey(): string {
    return `${this.storageKey}_schedule`;
  }

  private async setScheduledRetry(timestamp: number): Promise<void> {
    await update(this.getScheduleKey(), () => timestamp);
  }

  private async clearScheduledRetry(): Promise<void> {
    if (this._retryTimer) {
      clearTimeout(this._retryTimer);
      this._retryTimer = null;
    }
    await del(this.getScheduleKey());
  }

  private armarTimer(delay: number): void {
    if (this._retryTimer) clearTimeout(this._retryTimer);
    this._retryTimer = setTimeout(() => {
      this._retryTimer = null;
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        this.processQueue().catch(() => {});
      }
    }, delay);
  }

  private async scheduleNextRetry(queue: T[], minimoMs = 0): Promise<void> {
    if (queue.length === 0) {
      await this.clearScheduledRetry();
      return;
    }

    const now = Date.now();
    const nextRetry = Math.min(
      ...queue.map((item) => {
        if (!item.lastAttempt || (item.retryCount ?? 0) === 0) return now;
        return (
          new Date(item.lastAttempt).getTime() +
          this.getRetryDelay((item.retryCount ?? 1) - 1)
        );
      }),
    );

    // Nunca menos que `minimoMs` (evita laço quando a rodada foi interrompida
    // por falta de sessão/rede) nem menos que 1s.
    const delay = Math.max(nextRetry - now, minimoMs, 1000);
    await this.setScheduledRetry(now + delay);
    this.armarTimer(delay);
  }

  // ─── Error classification ────────────────────────────────────────────────

  protected isRetryableError(error: unknown): boolean {
    return !this.isNonRetryableError(error);
  }

  // ─── Sync logic ──────────────────────────────────────────────────────────

  /**
   * Subclasses MUST override this.
   * Implement the actual API call for one item.
   * Return true on success, false on permanent failure, throw on retryable failure.
   */
  protected abstract syncItem(item: T): Promise<boolean>;

  async processQueue(): Promise<SyncResult> {
    return this.acquireLock(async () => {
      const queue = await this.getQueue();
      if (queue.length === 0) {
        await this.clearScheduledRetry();
        this.dispatchStatus('idle');
        return { synced: 0, failed: 0, total: 0 };
      }

      // Sem rede: nem tenta (o evento `online` dispara a próxima rodada).
      if (estaOffline()) {
        return { synced: 0, failed: 0, total: queue.length };
      }

      this.dispatchStatus('syncing');

      // Save backup snapshot before processing
      await set(`${this.storageKey}_backup`, { snapshot: queue, timestamp: Date.now() });

      let synced = 0;
      let failed = 0;
      let permanentlyFailed = 0;
      let interrompidoPor: MotivoAdiamento | null = null;

      const retryable = queue.filter((item) => this.shouldRetry(item));

      for (const item of retryable) {
        try {
          const result = await this.syncItem(item);
          if (result) {
            await this.removeItem(item.id);
            synced++;
          } else {
            // Contrato do syncItem: false = falha definitiva
            permanentlyFailed++;
            failed++;
            await this.tratarFalhaPermanente(item, new Error('Registro recusado pelo servidor.'));
          }
        } catch (err) {
          const { mensagem: errorMessage } = extrairDadosDoErro(err);
          const classe = classificarErroDeSync(err, this.nonRetryableErrorPatterns);

          if (classe === 'sem-sessao' || classe === 'sem-rede') {
            // Não conta como tentativa. Os próximos itens falhariam igual:
            // interrompe a rodada e tenta de novo mais tarde.
            await this.updateItem(item.id, {
              syncError: errorMessage,
              adiadoPor: classe,
            } as Partial<T>);
            failed++;
            interrompidoPor = classe;
            break;
          }

          if (classe === 'permanente') {
            // Não adianta repetir — mas não some: vai para a fila de falhas.
            permanentlyFailed++;
            failed++;
            await this.tratarFalhaPermanente(item, err);
            continue;
          }

          // Temporário — conta tentativa e entra em backoff (com teto).
          await this.updateItem(item.id, {
            retryCount: (item.retryCount ?? 0) + 1,
            lastAttempt: new Date().toISOString(),
            syncError: errorMessage,
            adiadoPor: undefined,
          } as Partial<T>);
          failed++;
        }
      }

      // Emit completed event
      const result: SyncResult = {
        synced,
        failed,
        total: queue.length,
      };
      this.dispatchCompleted(result);

      const remaining = await this.getQueue();
      this.dispatchStatus(remaining.length > 0 ? 'backoff' : 'idle');

      if (remaining.length > 0) {
        // Backup passa a refletir só o que ainda falta (não ressuscita enviados).
        await set(`${this.storageKey}_backup`, { snapshot: remaining, timestamp: Date.now() });
        await this.scheduleNextRetry(remaining, interrompidoPor ? this.baseRetryMs : 0);
        if (permanentlyFailed > 0) {
          console.log(
            `[SyncEngine] ${permanentlyFailed} item(s) movido(s) para a fila de falhas.`,
          );
        }
      } else {
        await this.clearScheduledRetry();
        // All items processed — clean up backup
        await del(`${this.storageKey}_backup`);
      }

      return result;
    });
  }

  async forceSyncAll(): Promise<SyncResult> {
    // Ignora o backoff: zera tentativas e tenta tudo agora
    const queue = await this.getQueue();
    const reset = queue.map((item) => ({
      ...item,
      retryCount: 0,
      lastAttempt: undefined,
      syncError: undefined,
      adiadoPor: undefined,
    })) as unknown as T[];
    await this.persistQueue(reset);
    return this.processQueue();
  }

  // ─── Queue status ────────────────────────────────────────────────────────

  async getQueueStatus(): Promise<SyncQueueStatus> {
    const queue = await this.getQueue();
    const falhas = await this.getFailedCount();
    const ready = queue.filter((item) => this.shouldRetry(item)).length;
    const maxRetriesExceeded = queue.filter(
      (item) => (item.retryCount ?? 0) >= this.maxRetries,
    ).length;
    const inBackoff = queue.length - ready;
    const oldestItem =
      queue.length > 0
        ? queue.reduce((oldest, item) => {
            const itemTime = item.createdAt
              ? new Date(item.createdAt).getTime()
              : Date.now();
            const oldestTime = oldest.createdAt
              ? new Date(oldest.createdAt).getTime()
              : 0;
            return itemTime < oldestTime ? item : oldest;
          })
        : null;

    return {
      total: queue.length,
      ready,
      inBackoff,
      maxRetriesExceeded,
      oldestItem: oldestItem
        ? { id: oldestItem.id, createdAt: oldestItem.createdAt }
        : null,
      falhas,
    };
  }

  // ─── Event dispatching ───────────────────────────────────────────────────

  protected dispatchQueued(id: string): void {
    const detail = { id };
    window.dispatchEvent(new CustomEvent(SYNC_EVENTS.QUEUED, { detail }));
    // Legacy backward compat
    window.dispatchEvent(new CustomEvent(LEGACY_EVENTS.queued, { detail }));
  }

  protected dispatchStatus(status: 'idle' | 'syncing' | 'backoff'): void {
    const detail = { status };
    window.dispatchEvent(
      new CustomEvent(SYNC_EVENTS.STATUS_CHANGE, { detail }),
    );
    // Legacy backward compat
    window.dispatchEvent(
      new CustomEvent(LEGACY_EVENTS.statusChange, { detail }),
    );
  }

  protected dispatchCompleted(detail: SyncResult & { failedItem?: string; permanent?: boolean; error?: string }): void {
    window.dispatchEvent(new CustomEvent(SYNC_EVENTS.COMPLETED, { detail }));
    // Legacy backward compat
    window.dispatchEvent(new CustomEvent(LEGACY_EVENTS.completed, { detail }));
  }

  protected dispatchFailuresChanged(): void {
    window.dispatchEvent(
      new CustomEvent(SYNC_EVENTS.FAILURES_CHANGED, {
        detail: { storageKey: this.storageKey },
      }),
    );
  }

  // ─── Debounced reconnect handler ─────────────────────────────────────────

  /**
   * Call this from the online event listener.
   * Only runs one sync at a time (debounced).
   */
  handleOnline = (() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        timeoutId = null;
        this.processQueue().catch(console.error);
      }, this._debounceMs);
    };
  })();

  // ─── Static helper: set up global listeners ──────────────────────────────

  static setupGlobalListeners(...engines: SyncEngine<any>[]): () => void {
    const handleOnline = () => {
      engines.forEach((e) => e.handleOnline());
    };

    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }
}
