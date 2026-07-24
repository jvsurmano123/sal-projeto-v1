import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { cacheOfflineData, getCachedData } from '../lib/CacheEngine';

interface UseOfflineDataOptions {
  key: string;
  tableName: string;
  select?: string;
  filter?: (query: any) => any;
  dependencies?: any[];
  staleTime?: number;
  enabled?: boolean;
}

const DEFAULT_STALE_TIME = 24 * 60 * 60 * 1000; // 24 hours

export function useOfflineData<T>({
  key,
  tableName,
  select = '*',
  filter,
  dependencies = [],
  staleTime = DEFAULT_STALE_TIME,
  enabled = true,
}: UseOfflineDataOptions) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isStale, setIsStale] = useState(false);
  const [cacheAge, setCacheAge] = useState<number | null>(null);
  const [cacheVersion, setCacheVersion] = useState<number>(0);
  const staleTimeRef = useRef(staleTime);
  staleTimeRef.current = staleTime;

  useEffect(() => {
    const handleStatusChange = () => {
      const offline = !navigator.onLine;
      setIsOffline(offline);
      if (offline) setIsStale(true);
    };
    window.addEventListener('online', handleStatusChange);
    window.addEventListener('offline', handleStatusChange);
    return () => {
      window.removeEventListener('online', handleStatusChange);
      window.removeEventListener('offline', handleStatusChange);
    };
  }, []);

  const fetchData = async (isRefreshing = false) => {
    if (!isRefreshing) setLoading(true);
    setError(null);
    try {
      // Usa CacheEngine unificado em vez de prefixo próprio
      const cached = await getCachedData<{ data: T[]; cachedAt: number }>(key);

      if (cached && cached.data) {
        setData(cached.data);
        const age = Date.now() - cached.cachedAt;
        setCacheAge(age);
        setIsStale(age > staleTimeRef.current);
        if (isRefreshing) {
          // Atualiza version a partir do metadata do CacheEngine
          const allMeta = await (await import('../lib/CacheEngine')).getAllCachedMetadata();
          const meta = allMeta.find((m) => m.compoundKey === key);
          if (meta) setCacheVersion(meta.version);
        }
        if (!isRefreshing) setLoading(false);
      } else {
        setIsStale(true);
        setCacheAge(null);
      }

      if (navigator.onLine) {
        let query = supabase.from(tableName).select(select);
        if (filter) {
          query = filter(query);
        }

        const abortController = new AbortController();
        const timeoutId = setTimeout(() => abortController.abort(), 15000);

        const { data: remoteData, error: remoteError } = await query.abortSignal(abortController.signal);
        clearTimeout(timeoutId);

        if (remoteError) throw remoteError;

        if (remoteData) {
          const cacheEntry = {
            data: remoteData as T[],
            cachedAt: Date.now(),
          };
          try {
            // CacheEngine gerencia version incrementando automaticamente
            await cacheOfflineData(key, cacheEntry, { ttl: staleTimeRef.current });
            // Pega version atualizada
            const allMeta = await (await import('../lib/CacheEngine')).getAllCachedMetadata();
            const meta = allMeta.find((m) => m.compoundKey === key);
            if (meta) setCacheVersion(meta.version);
          } catch (cacheErr) {
            console.warn('Failed to cache data:', cacheErr);
          }
          setData(remoteData as T[]);
          setIsStale(false);
          setCacheAge(0);
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      console.error(`Error fetching ${tableName}:`, err);
      setError(err);

      // Fallback: tenta cache novamente depois do erro
      const cached = await getCachedData<{ data: T[] }>(key);
      if (cached?.data) {
        setData(cached.data);
        setIsStale(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (enabled) {
      fetchData();
    }
  }, [key, enabled, ...dependencies]);

  return {
    data,
    loading,
    error,
    isOffline,
    isStale,
    cacheAge,
    cacheVersion,
    refresh: () => fetchData(true),
  };
}
