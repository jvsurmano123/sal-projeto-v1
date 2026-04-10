import { get, set, del, keys, clear } from 'idb-keyval';

const OFFLINE_CACHE_PREFIX = 'offline_cache_';
const CACHE_METADATA_KEY = 'offline_cache_metadata';

export type OfflineCacheKey = 'farm' | 'retiros' | 'pastures' | 'supplements' | 'lots';

interface CacheMetadata {
  farm?: { updatedAt: string; version: number };
  retiros?: { updatedAt: string; version: number };
  pastures?: { updatedAt: string; version: number };
  supplements?: { updatedAt: string; version: number };
  lots?: { updatedAt: string; version: number };
}

export async function cacheOfflineData<T>(key: OfflineCacheKey, data: T): Promise<void> {
  try {
    await set(`${OFFLINE_CACHE_PREFIX}${key}`, data);

    const metadata: CacheMetadata = (await get(CACHE_METADATA_KEY)) || {};
    metadata[key] = {
      updatedAt: new Date().toISOString(),
      version: 1
    };
    await set(CACHE_METADATA_KEY, metadata);
  } catch (err) {
    console.error(`Failed to cache ${key}:`, err);
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error('Armazenamento local cheio. Limpe dados antigos.');
    }
    throw err;
  }
}

export async function getCachedOfflineData<T>(key: OfflineCacheKey): Promise<T | null> {
  try {
    const data = await get(`${OFFLINE_CACHE_PREFIX}${key}`);
    return data as T | null;
  } catch {
    return null;
  }
}

export async function getAllCachedMetadata(): Promise<CacheMetadata> {
  try {
    return (await get(CACHE_METADATA_KEY)) || {};
  } catch {
    return {};
  }
}

export async function getCacheAge(key: OfflineCacheKey): Promise<number | null> {
  const metadata = await getAllCachedMetadata();
  const entry = metadata[key];
  if (!entry) return null;

  return Date.now() - new Date(entry.updatedAt).getTime();
}

export async function clearOfflineCache(): Promise<void> {
  const allKeys = await keys();
  const offlineKeys = allKeys.filter(k =>
    typeof k === 'string' && k.startsWith(OFFLINE_CACHE_PREFIX)
  );

  for (const key of offlineKeys) {
    await del(key);
  }
  await del(CACHE_METADATA_KEY);
}

export async function removeOfflineCacheEntry(key: OfflineCacheKey): Promise<void> {
  await del(`${OFFLINE_CACHE_PREFIX}${key}`);

  const metadata: CacheMetadata = (await get(CACHE_METADATA_KEY)) || {};
  delete metadata[key];
  await set(CACHE_METADATA_KEY, metadata);
}

export async function isDataStale(key: OfflineCacheKey, maxAgeMs: number = 24 * 60 * 60 * 1000): Promise<boolean> {
  const age = await getCacheAge(key);
  if (age === null) return true;
  return age > maxAgeMs;
}

export async function getCacheSize(): Promise<number> {
  let totalSize = 0;
  const allKeys = await keys();

  for (const key of allKeys) {
    if (typeof key === 'string' && key.startsWith(OFFLINE_CACHE_PREFIX)) {
      try {
        const data = await get(key);
        totalSize += new Blob([JSON.stringify(data)]).size;
      } catch {
        // Skip invalid entries
      }
    }
  }

  return totalSize;
}

export async function getCacheSummary(): Promise<{ key: string; age: string; size: number }[]> {
  const metadata = await getAllCachedMetadata();
  const summary = [];

  for (const [key, meta] of Object.entries(metadata)) {
    const ageMs = Date.now() - new Date(meta.updatedAt).getTime();
    const ageStr = formatAge(ageMs);

    try {
      const data = await get(`${OFFLINE_CACHE_PREFIX}${key}`);
      const size = data ? new Blob([JSON.stringify(data)]).size : 0;
      summary.push({ key, age: ageStr, size });
    } catch {
      summary.push({ key, age: ageStr, size: 0 });
    }
  }

  return summary;
}

function formatAge(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d atrás`;
  if (hours > 0) return `${hours}h atrás`;
  if (minutes > 0) return `${minutes}m atrás`;
  return 'Agora';
}
