/**
 * offlineCache.ts — Wrapper de backward-compatibilidade.
 *
 * Todas as funções agora DELEGAM para o CacheEngine unificado.
 * A API pública exportada permanece a mesma para não quebrar consumidores
 * existentes, mas internamente usam o prefixo único 'cache_*'.
 *
 * @see CacheEngine.ts
 */
import {
  cacheOfflineData as engineCache,
  getCachedData as engineGet,
  clearCache as engineClear,
  removeCacheEntry as engineRemove,
  getCacheSize as engineSize,
  isDataStale as engineStale,
  getAllCachedMetadata as engineAllMeta,
  cleanupExpiredEntries,
  startAutoCleanup,
  checkQuota,
  startQuotaMonitor,
} from './CacheEngine';

import { supabase } from '../lib/supabase';

// ─── Constantes (mantidas para referência, consumidores podem importar) ────
export const OFFLINE_CACHE_PREFIX = 'cache_';
export const CACHE_METADATA_KEY = 'cache_metadata';
export const PASTOS_TRANSFER_CACHE_KEY = 'pastos_transfer_cache';
export const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

// ─── Tipos (backward-compat) ──────────────────────────────────────────────
export type OfflineCacheKey = 'farm' | 'retiros' | 'pastures' | 'supplements' | 'lots';

export interface CacheMetadata {
  [key: string]: { updatedAt: string; version: number };
}

export interface PastoCacheEntry {
  id: string;
  nome: string;
  lote_quantidade: number | null;
}

// ─── Funções de cache de pastos (T050 — ainda vivem aqui) ──────────────

export async function cachePastosDisponiveis(pastos: PastoCacheEntry[]): Promise<void> {
  await engineCache(PASTOS_TRANSFER_CACHE_KEY, pastos, {
    ttl: CACHE_TTL_MS,
  });
}

export async function getCachedPastosDisponiveis(): Promise<PastoCacheEntry[]> {
  const data = await engineGet<PastoCacheEntry[]>(PASTOS_TRANSFER_CACHE_KEY);
  return data ?? [];
}

export async function refreshPastosCache(): Promise<PastoCacheEntry[]> {
  try {
    // Conta só lotes ativos: pasto com lote arquivado não está ocupado
    const { data } = await supabase
      .from('pastures')
      .select('id, name, lots(count)')
      .is('lots.arquivado_em', null)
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

// ─── Delegação para CacheEngine ──────────────────────────────────────────

export async function cacheOfflineData<T>(
  key: OfflineCacheKey,
  data: T,
  contextKey?: string,
): Promise<void> {
  await engineCache(key, data, { contextKey });
}

export async function getCachedOfflineData<T>(
  key: OfflineCacheKey,
  contextKey?: string,
): Promise<T | null> {
  return engineGet<T>(key, contextKey);
}

export async function getAllCachedMetadata(): Promise<CacheMetadata> {
  const entries = await engineAllMeta();
  const meta: CacheMetadata = {};
  for (const e of entries) {
    meta[e.compoundKey] = {
      updatedAt: new Date(e.cachedAt).toISOString(),
      version: e.version,
    };
  }
  return meta;
}

export async function getCacheAge(
  key: OfflineCacheKey,
  contextKey?: string,
): Promise<number | null> {
  const entries = await engineAllMeta();
  const ck = contextKey ? `${key}_${contextKey}` : key;
  const found = entries.find((e) => e.compoundKey === ck);
  if (!found) return null;
  return Date.now() - found.cachedAt;
}

export async function clearOfflineCache(): Promise<void> {
  await engineClear();
}

export async function removeOfflineCacheEntry(key: OfflineCacheKey): Promise<void> {
  await engineRemove(key);
}

export async function isDataStale(
  key: OfflineCacheKey,
  maxAgeMs: number = 24 * 60 * 60 * 1000,
  contextKey?: string,
): Promise<boolean> {
  return engineStale(key, maxAgeMs, contextKey);
}

export async function getCacheSize(): Promise<number> {
  return engineSize();
}

export async function getCacheSummary(): Promise<{ key: string; age: string; size: number }[]> {
  const entries = await engineAllMeta();
  return entries.map((e) => ({
    key: e.compoundKey,
    age: formatAge(Date.now() - e.cachedAt),
    size: e.size,
  }));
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

// Re-exportar utilitários do CacheEngine para quem quiser usar diretamente
export { cleanupExpiredEntries, startAutoCleanup, checkQuota, startQuotaMonitor };
