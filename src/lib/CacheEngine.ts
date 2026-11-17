import { get, set, del, keys, update } from 'idb-keyval';

// ─── Constantes ────────────────────────────────────────────────
const PREFIX = 'cache_';
const METADATA_KEY = 'cache_metadata';
const DEFAULT_TTL = 24 * 60 * 60 * 1000; // 24 horas
/**
 * TTL para dados que precisam continuar disponíveis offline por tempo indeterminado
 * (ex.: dados do Modo Campo). A entrada só é trocada quando chega dado novo da rede.
 */
export const TTL_SEM_EXPIRACAO = Number.POSITIVE_INFINITY;
const CLEANUP_INTERVAL_MS = 30 * 60 * 1000; // 30 minutos

// ─── Constantes de cota IndexedDB ────────────────────────────
const QUOTA_WARN_THRESHOLD = 0.8; // 80%
const QUOTA_ESTIMATED_MAX = 50 * 1024 * 1024; // 50MB (estimativa conservadora)

let nextAccessOrder = Date.now();
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

// ─── Helpers internos ──────────────────────────────────────────

/** Gera a chave composta (ex: 'farm' ou 'lots_main') */
function compoundKey(key: string, contextKey?: string): string {
  return contextKey !== undefined && contextKey !== null
    ? `${key}_${contextKey}`
    : key;
}

/** Chave real no IndexedDB: 'cache_' + compoundKey */
function prefixed(ck: string): string {
  return `${PREFIX}${ck}`;
}

async function loadMeta(): Promise<CacheMetaMap> {
  try {
    return (await get<CacheMetaMap>(METADATA_KEY)) ?? {};
  } catch {
    return {};
  }
}

/**
 * Fila de escrita dos metadados. Toda alteração passa por aqui, em série, e
 * cada uma é um `update` do idb-keyval (ler-modificar-gravar numa única
 * transação). Assim duas gravações simultâneas não se sobrescrevem.
 */
let filaDeMeta: Promise<unknown> = Promise.resolve();

function alterarMeta<R>(alterar: (meta: CacheMetaMap) => R): Promise<R> {
  const execucao = filaDeMeta.then(async () => {
    let resultado!: R;
    await update<CacheMetaMap>(METADATA_KEY, (atual) => {
      const meta: CacheMetaMap = { ...(atual ?? {}) };
      resultado = alterar(meta);
      return meta;
    });
    return resultado;
  });
  filaDeMeta = execucao.catch(() => {});
  return execucao;
}

function expirou(entry: InternalMeta, agora = Date.now()): boolean {
  return agora - entry.cachedAt > entry.ttl;
}

// ─── Tipos públicos ────────────────────────────────────────────

export interface CacheOptions {
  ttl?: number;
  contextKey?: string;
  maxEntries?: number;
}

export interface CacheEntryMeta {
  compoundKey: string;
  cachedAt: number;
  version: number;
  ttl: number;
  size: number;
}

interface InternalMeta {
  cachedAt: number;
  version: number;
  accessOrder: number;
  ttl: number;
  size: number;
}

type CacheMetaMap = Record<string, InternalMeta>;

// ─── API pública ───────────────────────────────────────────────

/**
 * Armazena dados no cache offline com suporte a TTL, LRU e contexto.
 *
 * @param key   - Identificador principal (ex: 'farm', 'pastures')
 * @param data  - Dados a armazenar
 * @param options
 *   - ttl:      Tempo de vida em ms (default: 24h)
 *   - contextKey: Chave de contexto para isolar por farmId etc.
 *   - maxEntries: Máximo de entradas no cache; atinge → remove a mais antiga (LRU)
 */
export async function cacheOfflineData<T>(
  key: string,
  data: T,
  options?: CacheOptions,
): Promise<void> {
  const ck = compoundKey(key, options?.contextKey);
  const pk = prefixed(ck);
  const ttl = options?.ttl ?? DEFAULT_TTL;

  try {
    const serialized = JSON.stringify(data);
    const size = new Blob([serialized]).size;

    await set(pk, data);

    const removidas = await alterarMeta((meta) => {
      const existing = meta[ck];
      meta[ck] = {
        cachedAt: Date.now(),
        version: existing ? existing.version + 1 : 1,
        accessOrder: nextAccessOrder++,
        ttl,
        size,
      };

      // ─ LRU eviction ──────────────────────────────────────────
      const evicted: string[] = [];
      const maxEntries = options?.maxEntries;
      if (maxEntries && maxEntries > 0) {
        const entries = Object.entries(meta).sort(
          (a, b) => a[1].accessOrder - b[1].accessOrder,
        );
        while (entries.length > maxEntries) {
          const [oldestKey] = entries.shift()!;
          delete meta[oldestKey];
          evicted.push(oldestKey);
        }
      }
      return evicted;
    });

    for (const oldestKey of removidas) {
      try {
        await del(prefixed(oldestKey));
      } catch {
        /* skip */
      }
    }
  } catch (err) {
    console.error(`[CacheEngine] Falha ao cachear "${ck}":`, err);
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error('Armazenamento local cheio. Limpe dados antigos.');
    }
    throw err;
  }
}

/**
 * Recupera dados do cache.
 * - Se a entrada expirou (TTL), remove e retorna `null`.
 * - Atualiza a ordem de acesso (LRU).
 */
export async function getCachedData<T>(
  key: string,
  contextKey?: string,
): Promise<T | null> {
  const ck = compoundKey(key, contextKey);
  const pk = prefixed(ck);

  try {
    const meta = await loadMeta();
    const entry = meta[ck];

    // ─ TTL: expirou → retorna null. A remoção fica com o cleanup periódico,
    //   para a leitura não apagar dado que ainda pode ser útil offline.
    if (entry && expirou(entry)) return null;

    const data = await get<T>(pk);

    // Atualiza ordem de acesso (LRU) mesmo em leitura
    if (data !== undefined && data !== null && entry) {
      const ordem = nextAccessOrder++;
      await alterarMeta((m) => {
        if (m[ck]) m[ck] = { ...m[ck], accessOrder: ordem };
      });
    }

    return data !== undefined ? data : null;
  } catch {
    return null;
  }
}

/**
 * Retorna metadados de TODAS as entradas não expiradas, com tamanhos reais.
 */
export async function getAllCachedMetadata(): Promise<CacheEntryMeta[]> {
  const meta = await loadMeta();
  const now = Date.now();
  const result: CacheEntryMeta[] = [];

  for (const [ck, entry] of Object.entries(meta)) {
    if (!expirou(entry, now)) {
      result.push({ compoundKey: ck, ...entry });
    }
  }

  return result;
}

/** Remove TODAS as entradas do cache (dados + metadados). */
export async function clearCache(): Promise<void> {
  const allKeys = await keys();
  const toDelete = allKeys.filter(
    (k): k is string => typeof k === 'string' && k.startsWith(PREFIX),
  );
  for (const k of toDelete) {
    await del(k);
  }
  await alterarMeta((meta) => {
    for (const k of Object.keys(meta)) delete meta[k];
  });
}

/**
 * Remove UMA entrada específica do cache.
 * @param key        - Identificador principal
 * @param contextKey - Contexto opcional (se omitido, remove apenas a entrada sem contexto)
 */
export async function removeCacheEntry(
  key: string,
  contextKey?: string,
): Promise<void> {
  const ck = compoundKey(key, contextKey);
  await del(prefixed(ck));
  await alterarMeta((meta) => {
    delete meta[ck];
  });
}

/**
 * Retorna o tamanho total do cache (soma dos `size` salvos nos metadados)
 * sem precisar carregar todos os dados na memória.
 */
export async function getCacheSize(): Promise<number> {
  const meta = await loadMeta();
  let total = 0;
  for (const entry of Object.values(meta)) {
    total += entry.size;
  }
  return total;
}

/**
 * Verifica se uma entrada está obsoleta.
 * Se estiver, DELETA a entrada automaticamente.
 *
 * @param key        - Identificador principal
 * @param maxAgeMs   - Idade máxima aceitável (default: 24h)
 * @param contextKey - Contexto opcional
 * @returns `true` se obsoleto/não existir; `false` se ainda fresco
 */
export async function isDataStale(
  key: string,
  maxAgeMs: number = DEFAULT_TTL,
  contextKey?: string,
): Promise<boolean> {
  const ck = compoundKey(key, contextKey);
  const meta = await loadMeta();
  const entry = meta[ck];

  if (!entry) return true;

  const age = Date.now() - entry.cachedAt;
  if (age > maxAgeMs) {
    // Entrada sem expiração (dados do campo) nunca é apagada aqui: só é "velha".
    if (entry.ttl !== TTL_SEM_EXPIRACAO) {
      await del(prefixed(ck));
      await alterarMeta((m) => {
        delete m[ck];
      });
    }
    return true;
  }

  return false;
}

// ─── Auto-cleanup periódico ────────────────────────────────────

/**
 * Verifica a cota atual do IndexedDB em relação ao máximo estimado.
 * @returns Uso em bytes, percentual e flag se está próximo do limite
 */
export async function checkQuota(): Promise<{
  usageBytes: number;
  usagePct: number;
  isNearLimit: boolean;
}> {
  const usageBytes = await getCacheSize();
  const usagePct = usageBytes / QUOTA_ESTIMATED_MAX;
  const isNearLimit = usagePct >= QUOTA_WARN_THRESHOLD;
  return { usageBytes, usagePct, isNearLimit };
}

export async function cleanupExpiredEntries(): Promise<number> {
  const now = Date.now();
  const expiradas = await alterarMeta((meta) => {
    const lista: string[] = [];
    for (const [ck, entry] of Object.entries(meta)) {
      if (expirou(entry, now)) {
        delete meta[ck];
        lista.push(ck);
      }
    }
    return lista;
  });

  let removed = 0;
  for (const ck of expiradas) {
    try {
      await del(prefixed(ck));
      removed++;
    } catch {
      /* skip */
    }
  }

  if (removed > 0) {
    console.log(`[CacheEngine] Cleanup: ${removed} entrada(s) expirada(s) removida(s)`);
  }

  // ─ Verifica cota após limpeza ──────────────────────────────
  const { usageBytes, usagePct, isNearLimit } = await checkQuota();
  if (isNearLimit) {
    console.warn(
      `[CacheEngine] Cota ainda elevada após cleanup: ` +
        `${(usageBytes / 1024 / 1024).toFixed(1)}MB / ${(QUOTA_ESTIMATED_MAX / 1024 / 1024).toFixed(0)}MB ` +
        `(${(usagePct * 100).toFixed(0)}%) — considere limpar cache manualmente.`,
    );
  }

  return removed;
}

/**
 * Inicia o cleanup automático a cada 30 minutos.
 * Retorna uma função `stop()` para interromper.
 *
 * Chamar no bootstrap da aplicação (ex: App.tsx useEffect).
 */
export function startAutoCleanup(): () => void {
  if (typeof window !== 'undefined' && cleanupTimer === null) {
    console.log('[CacheEngine] Auto-cleanup iniciado (a cada 30 min)');
    cleanupTimer = setInterval(() => {
      cleanupExpiredEntries().catch((err) =>
        console.error('[CacheEngine] Erro no auto-cleanup:', err),
      );
    }, CLEANUP_INTERVAL_MS);
  }

  return () => {
    if (cleanupTimer !== null) {
      clearInterval(cleanupTimer);
      cleanupTimer = null;
    }
  };
}

// ─── Monitor de cota IndexedDB ─────────────────────────────────

const QUOTA_MONITOR_DEFAULT_MS = 5 * 60 * 1000; // 5 minutos

/**
 * Inicia monitoramento periódico da cota IndexedDB.
 * Dispara um evento custom 'cache:quota-warning' com detalhes
 * quando a cota atinge 80% ou mais.
 *
 * @param intervalMs - Intervalo entre verificações (default: 5 min)
 * @returns Função stop() para cancelar o monitoramento
 */
export function startQuotaMonitor(intervalMs?: number): () => void {
  const ms = intervalMs ?? QUOTA_MONITOR_DEFAULT_MS;

  const id = setInterval(async () => {
    try {
      const quota = await checkQuota();
      if (quota.isNearLimit) {
        const usageMb = (quota.usageBytes / 1024 / 1024).toFixed(1);
        const maxMb = (QUOTA_ESTIMATED_MAX / 1024 / 1024).toFixed(0);
        const pct = (quota.usagePct * 100).toFixed(0);

        console.warn(
          `[CacheEngine] Cota IndexedDB em ${pct}% (${usageMb}MB / ${maxMb}MB). ` +
            `Considere executar cleanupExpiredEntries() ou clearCache().`,
        );

        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('cache:quota-warning', {
              detail: {
                usageBytes: quota.usageBytes,
                usagePct: quota.usagePct,
                usageMB: Number(usageMb),
                maxMB: Number(maxMb),
                isNearLimit: true,
              },
            }),
          );
        }
      }
    } catch (err) {
      console.error('[CacheEngine] Erro no monitor de cota:', err);
    }
  }, ms);

  return () => clearInterval(id);
}
