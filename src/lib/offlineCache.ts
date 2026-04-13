import { get, set, del, keys } from 'idb-keyval';
import { supabase } from '../lib/supabase';

const OFFLINE_CACHE_PREFIX = 'offline_cache_';
const CACHE_METADATA_KEY = 'offline_cache_metadata';
const PASTOS_TRANSFER_CACHE_KEY = 'pastos_transfer_cache';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

export type OfflineCacheKey = 'farm' | 'retiros' | 'pastures' | 'supplements' | 'lots';

interface CacheMetadata {
  farm?: { updatedAt: string; version: number };
  retiros?: { updatedAt: string; version: number };
  pastures?: { updatedAt: string; version: number };
  supplements?: { updatedAt: string; version: number };
  lots?: { updatedAt: string; version: number };
}

// Transfer-specific cache helpers (T050)
export interface PastoCacheEntry {
  id: string;
  nome: string;
  lote_quantidade: number | null;
}

export async function cachePastosDisponiveis(pastos: PastoCacheEntry[]): Promise<void> {
  await set(PASTOS_TRANSFER_CACHE_KEY, {
    pastos,
    cachedAt: new Date().toISOString(),
  });
}

export async function getCachedPastosDisponiveis(): Promise<PastoCacheEntry[]> {
  try {
    const cached = await get<{ pastos: PastoCacheEntry[]; cachedAt: string }>(PASTOS_TRANSFER_CACHE_KEY);
    if (cached) {
      const age = Date.now() - new Date(cached.cachedAt).getTime();
      if (age < CACHE_TTL_MS) {
        return cached.pastos;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export async function refreshPastosCache(): Promise<PastoCacheEntry[]> {
  try {
    const { data } = await supabase
      .from('pastures')
      .select('id, name, lots(count)')
      .order('name');

    const pastos = (data || []).map((p: any) => ({
      id: p.id,
      nome: p.name,
      lote_quantidade: p.lots?.[0]?.count || null,
    }));

    await cachePastosDisponiveis(pastos);
    return pastos;
  } catch {
    return [];
  }
}

export async function cacheOfflineData<T>(key: OfflineCacheKey, data: T, contextKey?: string): Promise<void> {
  const finalKey = contextKey ? `${key}_${contextKey}` : key;
  try {
    await set(`${OFFLINE_CACHE_PREFIX}${finalKey}`, data);

    const metadata: CacheMetadata = (await get(CACHE_METADATA_KEY)) || {};
    // @ts-ignore - allowing dynamic keys in metadata for context isolation
    metadata[finalKey] = {
      updatedAt: new Date().toISOString(),
      version: 1
    };
    await set(CACHE_METADATA_KEY, metadata);
  } catch (err) {
    console.error(`Failed to cache ${finalKey}:`, err);
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error('Armazenamento local cheio. Limpe dados antigos.');
    }
    throw err;
  }
}

export async function getCachedOfflineData<T>(key: OfflineCacheKey, contextKey?: string): Promise<T | null> {
  const finalKey = contextKey ? `${key}_${contextKey}` : key;
  try {
    const data = await get(`${OFFLINE_CACHE_PREFIX}${finalKey}`);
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

export async function getCacheAge(key: OfflineCacheKey, contextKey?: string): Promise<number | null> {
  const finalKey = contextKey ? `${key}_${contextKey}` : key;
  const metadata = await getAllCachedMetadata();
  // @ts-ignore
  const entry = metadata[finalKey];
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

export async function isDataStale(key: OfflineCacheKey, maxAgeMs: number = 24 * 60 * 60 * 1000, contextKey?: string): Promise<boolean> {
  const age = await getCacheAge(key, contextKey);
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
