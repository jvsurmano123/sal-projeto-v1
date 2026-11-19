/**
 * CacheEngine — cache chave/valor no IndexedDB (idb-keyval).
 *
 * SEM PRAZO DE VALIDADE: nenhuma entrada some ou deixa de ser lida por causa
 * da idade. No campo, dado de dias atrás é melhor que nenhum; a entrada só é
 * trocada quando chega dado novo da rede. A opção `ttl` continua aceita (e
 * guardada nos metadados) para não quebrar quem a passa, mas é IGNORADA na
 * leitura e na limpeza. Quem quiser saber se o dado é velho usa `isDataStale`,
 * que só responde pela idade e não apaga nada.
 *
 * As telas de campo leem do banco local (`src/lib/bancoLocal.ts`); este cache
 * fica para o perfil do usuário (`profile_<id>`, lido pelo useAuth) e telas
 * que ainda não migraram.
 *
 * Entradas com contexto `campo_` (Modo Campo) nunca são removidas pelo LRU.
 */
import { get, set, del, keys, update } from 'idb-keyval';

// ─── Constantes ────────────────────────────────────────────────
const PREFIX = 'cache_';
const METADATA_KEY = 'cache_metadata';
/** Idade padrão que `isDataStale` considera "velha" (não apaga nada). */
const DEFAULT_TTL = 24 * 60 * 60 * 1000; // 24 horas
/**
 * Mantido por compatibilidade: hoje toda entrada é "sem expiração".
 */
export const TTL_SEM_EXPIRACAO = Number.POSITIVE_INFINITY;
const CLEANUP_INTERVAL_MS = 30 * 60 * 1000; // 30 minutos

// ─── Constantes de cota IndexedDB ────────────────────────────
const QUOTA_WARN_THRESHOLD = 0.8; // 80%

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

/** Entradas do Modo Campo (`<chave>_campo_<farm>_<user>`): o LRU nunca as remove. */
function protegidaDoLru(ck: string): boolean {
  return ck.includes('_campo_') || ck.startsWith('campo_');
}

// ─── Tipos públicos ────────────────────────────────────────────

export interface CacheOptions {
  /**
   * IGNORADO: o cache não expira mais. Continua aceito (e guardado nos
   * metadados) para não quebrar quem passa.
   */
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
 * Armazena dados no cache offline com suporte a LRU e contexto.
 *
 * @param key   - Identificador principal (ex: 'farm', 'pastures')
 * @param data  - Dados a armazenar
 * @param options
 *   - ttl:      IGNORADO (o cache não expira); só fica registrado nos metadados
 *   - contextKey: Chave de contexto para isolar por farmId etc.
 *   - maxEntries: Máximo de entradas no cache; atinge → remove a menos usada
 *                 (LRU), nunca uma entrada do Modo Campo (`campo_`)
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
        const total = Object.keys(meta).length;
        const candidatas = Object.entries(meta)
          .filter(([k]) => k !== ck && !protegidaDoLru(k))
          .sort((a, b) => a[1].accessOrder - b[1].accessOrder);
        let excesso = total - maxEntries;
        while (excesso > 0 && candidatas.length > 0) {
          const [oldestKey] = candidatas.shift()!;
          delete meta[oldestKey];
          evicted.push(oldestKey);
          excesso--;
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
 * Recupera dados do cache. Nunca devolve `null` por idade: o dado vale até
 * ser substituído. Atualiza a ordem de acesso (LRU).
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
 * Retorna metadados de TODAS as entradas (nenhuma expira), com tamanhos reais.
 */
export async function getAllCachedMetadata(): Promise<CacheEntryMeta[]> {
  const meta = await loadMeta();
  return Object.entries(meta).map(([ck, entry]) => ({
    compoundKey: ck,
    cachedAt: entry.cachedAt,
    version: entry.version,
    ttl: entry.ttl,
    size: entry.size,
  }));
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
 * Remove as entradas do cache cuja chave contém `trecho` (ex.: o id de uma
 * fazenda de que a pessoa saiu). Devolve quantas removeu.
 */
export async function removerCachePorTrecho(trecho: string): Promise<number> {
  if (!trecho) return 0;
  const todas = await keys();
  const alvo = todas.filter(
    (k): k is string => typeof k === 'string' && k.startsWith(PREFIX) && k !== METADATA_KEY && k.includes(trecho),
  );
  for (const k of alvo) await del(k);
  await alterarMeta((meta) => {
    for (const k of Object.keys(meta)) if (prefixed(k).includes(trecho)) delete meta[k];
  });
  return alvo.length;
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
 * Verifica se uma entrada está obsoleta (mais velha que `maxAgeMs`).
 * Só responde: NÃO apaga a entrada (o dado velho continua legível offline).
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

  return Date.now() - entry.cachedAt > maxAgeMs;
}

// ─── Auto-cleanup periódico ────────────────────────────────────

/**
 * Lê a cota real do origin (`navigator.storage.estimate()`): soma o Dexie
 * (pacote de campo e outbox), o idb-keyval e o cache do service worker. O
 * percentual é `usage / quota` do navegador, não um teto fixo.
 *
 * Sem a API (navegador antigo) devolve zeros e `isNearLimit: false`.
 */
export async function checkQuota(): Promise<{
  usageBytes: number;
  quotaBytes: number;
  usagePct: number;
  isNearLimit: boolean;
}> {
  const vazio = { usageBytes: 0, quotaBytes: 0, usagePct: 0, isNearLimit: false };
  try {
    if (typeof navigator === 'undefined' || typeof navigator.storage?.estimate !== 'function') return vazio;
    const { usage, quota } = await navigator.storage.estimate();
    if (typeof usage !== 'number' || typeof quota !== 'number' || quota <= 0) return vazio;
    const usagePct = usage / quota;
    return { usageBytes: usage, quotaBytes: quota, usagePct, isNearLimit: usagePct >= QUOTA_WARN_THRESHOLD };
  } catch {
    return vazio;
  }
}

/**
 * Limpeza periódica. O cache não expira mais: nenhuma entrada é removida por
 * idade (o nome ficou por compatibilidade). Hoje só confere a cota e avisa.
 *
 * @returns Quantas entradas foram removidas (sempre 0).
 */
export async function cleanupExpiredEntries(): Promise<number> {
  const removed = 0;

  // ─ Verifica cota ───────────────────────────────────────────
  const { usageBytes, quotaBytes, usagePct, isNearLimit } = await checkQuota();
  if (isNearLimit) {
    console.warn(
      `[CacheEngine] Cota elevada: ` +
        `${(usageBytes / 1024 / 1024).toFixed(1)}MB / ${(quotaBytes / 1024 / 1024).toFixed(0)}MB ` +
        `(${(usagePct * 100).toFixed(0)}%) — considere limpar cache manualmente.`,
    );
  }

  return removed;
}

/**
 * Inicia o cleanup automático (só verificação de cota) a cada 30 minutos.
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
        const maxMb = (quota.quotaBytes / 1024 / 1024).toFixed(0);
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
