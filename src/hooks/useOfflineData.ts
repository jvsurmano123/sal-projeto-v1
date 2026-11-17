import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { cacheOfflineData, getCachedData } from '../lib/CacheEngine';
import { buscarTodasAsPaginas } from '../lib/buscarTodasAsPaginas';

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
  const fetchDataRef = useRef<((isRefreshing?: boolean) => Promise<void>) | undefined>(undefined);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      // Reconectou: busca dados frescos do servidor
      fetchDataRef.current?.(true);
    };
    const handleOffline = () => {
      setIsOffline(true);
      setIsStale(true);
    };
    // Após a fila offline ser sincronizada, re-busca para exibir os dados
    // recém-enviados ao servidor (evita "sumir" da UI).
    const handleDataSynced = () => {
      if (navigator.onLine) fetchDataRef.current?.(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('app:data-synced', handleDataSynced);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('app:data-synced', handleDataSynced);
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
        const montarConsulta = () => {
          let query = supabase.from(tableName).select(select);
          if (filter) {
            query = filter(query);
          }
          return query;
        };

        const abortController = new AbortController();
        const timeoutId = setTimeout(() => abortController.abort(), 15000);

        let remoteData: T[];
        try {
          const consultaComLimite = (montarConsulta() as unknown as { url?: URL }).url?.searchParams.has('limit') ?? false;
          if (consultaComLimite) {
            // O `filter` já limita (`.limit(n)`): uma requisição só, como antes.
            const { data, error: remoteError } = await montarConsulta().abortSignal(abortController.signal);
            if (remoteError) throw remoteError;
            remoteData = (data ?? []) as T[];
          } else {
            // Sem limite explícito: pagina para não perder linhas além das 1000 do PostgREST.
            remoteData = await buscarTodasAsPaginas<T>((de, ate) =>
              montarConsulta().order('id', { ascending: true }).range(de, ate).abortSignal(abortController.signal),
            );
          }
        } finally {
          clearTimeout(timeoutId);
        }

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

  fetchDataRef.current = fetchData;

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
