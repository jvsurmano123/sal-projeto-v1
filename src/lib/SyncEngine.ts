import { get, set, update, del } from 'idb-keyval';

// ─── Events ────────────────────────────────────────────────────────────────

export const SYNC_EVENTS = {
  QUEUED: 'sync:queued',
  STATUS_CHANGE: 'sync:status-change',
  COMPLETED: 'sync:completed',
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
  maxRetriesExceeded: number;
  oldestItem: { id: string; createdAt?: string } | null;
}

export interface SyncResult {
  synced: number;
  failed: number;
  total: number;
}

// ─── Base Sync Engine ──────────────────────────────────────────────────────

export interface SyncEngineItem {
  id: string;
  retryCount?: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt?: string;
}

export interface SyncEngineConfig {
  /** IndexedDB key for this queue */
  storageKey: string;
  /** Maximum retries before permanent failure */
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
}

export abstract class SyncEngine<T extends SyncEngineItem> {
  protected readonly storageKey: string;
  protected readonly maxRetries: number;
  protected readonly baseRetryMs: number;
  protected readonly maxRetryMs: number;
  protected readonly maxQueueSize: number;
  protected readonly nonRetryableErrorPatterns: RegExp[];

  /** Promise-chain lock — fully atomic, no boolean race condition */
  private _lock: Promise<void> = Promise.resolve();

  private _debounceMs = 500;

  constructor(config: SyncEngineConfig) {
    this.storageKey = config.storageKey;
    this.maxRetries = config.maxRetries ?? 5;
    this.baseRetryMs = config.baseRetryMs ?? 30000;
    this.maxRetryMs = config.maxRetryMs ?? 3_600_000; // 1h
    this.maxQueueSize = config.maxQueueSize ?? 200;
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
      createdAt: new Date().toISOString(),
    } as unknown as T;

    try {
      await update(this.storageKey, (val: any) => {
        const current = Array.isArray(val) ? val : [];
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
    await update(this.storageKey, (val: any) => {
      const queue = Array.isArray(val) ? val : [];
      return queue.filter((item: T) => item.id !== id);
    });
  }

  async updateItem(id: string, patch: Partial<T>): Promise<void> {
    await update(this.storageKey, (val: any) => {
      const queue = Array.isArray(val) ? val : [];
      return queue.map((item: T) =>
        item.id === id ? { ...item, ...patch } : item,
      );
    });
  }

  async clearQueue(): Promise<void> {
    await del(this.storageKey);
    this.dispatchCompleted({ synced: 0, failed: 0, total: 0 });
  }

  // ─── Backup / recovery ──────────────────────────────────────────────────

  /**
   * Recover items from a backup snapshot taken before processQueue() ran.
   * Only restores items that are not already present in the current queue.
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
      const currentIds = new Set(current.map((i) => i.id));
      const toRestore = backup.snapshot.filter((item) => !currentIds.has(item.id));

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

  /** Multiplicative symmetric jitter: base × 2^try × [0.75, 1.25] */
  protected getRetryDelay(retryCount: number): number {
    const exp = Math.min(retryCount, this.maxRetries);
    const baseDelay = this.baseRetryMs * Math.pow(2, exp);
    // Symmetric jitter: ±25%
    const halfJitter = baseDelay * 0.25;
    const jitter = halfJitter * (Math.random() * 2 - 1);
    return Math.min(baseDelay + jitter, this.maxRetryMs);
  }

  protected shouldRetry(item: T): boolean {
    if ((item.retryCount ?? 0) >= this.maxRetries) return false;
    if (item.lastAttempt) {
      const elapsed = Date.now() - new Date(item.lastAttempt).getTime();
      const delay = this.getRetryDelay(item.retryCount ?? 0);
      if (elapsed < delay) return false;
    }
    return true;
  }

  protected isNonRetryableError(error: unknown): boolean {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : String(error);
    return this.nonRetryableErrorPatterns.some((pattern) =>
      pattern.test(message),
    );
  }

  // ─── Backoff schedule persistence in IndexedDB ────────────────────────────

  private getScheduleKey(): string {
    return `${this.storageKey}_schedule`;
  }

  private async setScheduledRetry(timestamp: number): Promise<void> {
    await update(this.getScheduleKey(), () => timestamp);
  }

  private async clearScheduledRetry(): Promise<void> {
    await del(this.getScheduleKey());
  }

  private async scheduleNextRetry(): Promise<void> {
    const queue = await this.getQueue();
    const retryable = queue.filter((item) => this.shouldRetry(item));
    if (retryable.length === 0) {
      await this.clearScheduledRetry();
      return;
    }

    const nextRetry = Math.min(
      ...retryable.map((item) => {
        const lastAttempt = item.lastAttempt
          ? new Date(item.lastAttempt).getTime()
          : Date.now();
        return lastAttempt + this.getRetryDelay(item.retryCount ?? 0);
      }),
    );

    const delay = Math.max(nextRetry - Date.now(), 0);
    await this.setScheduledRetry(Date.now() + delay);

    // Set a real timeout AND persist it
    setTimeout(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        this.processQueue().catch(() => {});
      }
    }, delay);
  }

  // ─── Error classification ────────────────────────────────────────────────

  protected isRetryableError(error: unknown): boolean {
    if (this.isNonRetryableError(error)) return false;
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : String(error);

    // Network errors are retryable
    if (
      /fetch|network|econnrefused|timeout|abort/i.test(message)
    ) return true;

    // 5xx errors are retryable
    if (/^5\d\d$/.test(message)) return true;

    // By default, assume retryable (but not for non-retryable patterns above)
    return true;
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
        this.dispatchStatus('idle');
        return { synced: 0, failed: 0, total: 0 };
      }

      this.dispatchStatus('syncing');

      // Save backup snapshot before processing
      await set(`${this.storageKey}_backup`, { snapshot: queue, timestamp: Date.now() });

      let synced = 0;
      let failed = 0;
      let permanentlyFailed = 0;

      const retryable = queue.filter((item) => this.shouldRetry(item));
      const permanentlyFailedItems: T[] = [];

      for (const item of retryable) {
        try {
          const result = await this.syncItem(item);
          if (result) {
            await this.removeItem(item.id);
            synced++;
          }
        } catch (err) {
          const errorMessage =
            err instanceof Error ? err.message : String(err);

          if (this.isNonRetryableError(err)) {
            // Permanent failure — remove and notify
            permanentlyFailed++;
            permanentlyFailedItems.push(item);
            await this.removeItem(item.id);
            this.dispatchCompleted({
              synced: 0,
              failed: 1,
              total: 1,
              failedItem: item.id,
              permanent: true,
              error: errorMessage,
            });
            console.warn(
              `[SyncEngine] Permanent failure for ${item.id}: ${errorMessage}. Removed from queue.`,
            );
          } else {
            // Retryable — update retry count
            const newRetryCount = (item.retryCount ?? 0) + 1;
            await this.updateItem(item.id, {
              retryCount: newRetryCount,
              lastAttempt: new Date().toISOString(),
              syncError: errorMessage,
            } as Partial<T>);
            failed++;
          }
        }
      }

      // Emit completed event
      const result: SyncResult = {
        synced,
        failed,
        total: queue.length,
      };
      this.dispatchCompleted(result);

      // Schedule next retry if there are still failed items
      const remaining = await this.getQueue();
      const stillRetryable = remaining.filter((item) =>
        this.shouldRetry(item),
      );
      const status = stillRetryable.length > 0 ? 'backoff' : 'idle';
      this.dispatchStatus(status);

      if (remaining.length > 0) {
        await this.scheduleNextRetry();
        if (permanentlyFailed > 0) {
          console.log(
            `[SyncEngine] ${permanentlyFailed} item(s) removed permanently (non-retryable error).`,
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
    // Reset all retryCounts to force retry
    const queue = await this.getQueue();
    const reset = queue.map((item) => ({
      ...item,
      retryCount: 0,
      lastAttempt: undefined,
      syncError: undefined,
    })) as unknown as T[];
    await this.persistQueue(reset);
    return this.processQueue();
  }

  // ─── Queue status ────────────────────────────────────────────────────────

  async getQueueStatus(): Promise<SyncQueueStatus> {
    const queue = await this.getQueue();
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

    const handleOffline = () => {
      // Nothing special needed
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }
}
