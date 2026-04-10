import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { get, set } from 'idb-keyval';

interface UseOfflineDataOptions<T> {
  key: string;
  tableName: string;
  select?: string;
  filter?: (query: any) => any;
  dependencies?: any[];
}

export function useOfflineData<T>({ 
  key, 
  tableName, 
  select = '*', 
  filter, 
  dependencies = [] 
}: UseOfflineDataOptions<T>) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleStatusChange = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', handleStatusChange);
    window.addEventListener('offline', handleStatusChange);
    return () => {
      window.removeEventListener('online', handleStatusChange);
      window.removeEventListener('offline', handleStatusChange);
    };
  }, []);

  const fetchData = async (isRefreshing = false) => {
    if (!isRefreshing) setLoading(true);
    try {
      // 1. Try to load from Cache first for immediate UI
      const cached = await get(key);
      if (cached) {
        setData(cached);
        if (!isRefreshing) setLoading(false);
      }

      // 2. Fetch from Network if online
      if (navigator.onLine) {
        let query = supabase.from(tableName).select(select);
        if (filter) {
          query = filter(query);
        }
        
        const { data: remoteData, error: remoteError } = await query;
        
        if (remoteError) throw remoteError;
        
        if (remoteData) {
          setData(remoteData as T[]);
          await set(key, remoteData);
        }
      }
    } catch (err: any) {
      console.error(`Error fetching ${tableName}:`, err);
      setError(err);
      
      // Fallback to cache if network fails
      const cached = await get(key);
      if (cached) setData(cached);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, dependencies);

  return { data, loading, error, isOffline, refresh: fetchData };
}
