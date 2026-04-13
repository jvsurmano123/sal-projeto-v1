import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { get, set } from 'idb-keyval';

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

interface CachedData<T> {
  data: T[];
  cachedAt: number;
  version: number;
}

export function useOfflineData<T>({ 
  key, 
  tableName, 
  select = '*', 
  filter, 
  dependencies = [],
  staleTime = DEFAULT_STALE_TIME,
  enabled = true
}: UseOfflineDataOptions) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isStale, setIsStale] = useState(false);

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
      const cacheKey = `offline_data_${key}`;
      const cached: CachedData<T> | null = await get(cacheKey) ?? null;
      
      if (cached && cached.data) {
        setData(cached.data);
        const age = Date.now() - cached.cachedAt;
        setIsStale(age > staleTime);
        if (!isRefreshing) setLoading(false);
      } else {
        setIsStale(true);
      }

      if (navigator.onLine) {
        let query = supabase.from(tableName).select(select);
        if (filter) {
          query = filter(query);
        }
        
        const { data: remoteData, error: remoteError } = await query;
        
        if (remoteError) throw remoteError;
        
        if (remoteData) {
          const cacheEntry: CachedData<T> = {
            data: remoteData as T[],
            cachedAt: Date.now(),
            version: 1
          };
          await set(cacheKey, cacheEntry);
          setData(remoteData as T[]);
          setIsStale(false);
        }
      }
    } catch (err: any) {
      console.error(`Error fetching ${tableName}:`, err);
      setError(err);
      
      const cacheKey = `offline_data_${key}`;
      const cached: CachedData<T> | null = await get(cacheKey) ?? null;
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
  }, dependencies);

  // Always fetch from network on mount to ensure fresh data
  useEffect(() => {
    if (enabled && navigator.onLine) {
      fetchData(true);
    }
  }, [enabled]);

  return { data, loading, error, isOffline, isStale, refresh: () => fetchData(true) };
}
