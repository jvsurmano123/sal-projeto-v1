import { get, set } from 'idb-keyval';
import { supabase } from '../lib/supabase';

const CONNECTIVITY_KEY = 'transfer_connectivity_state';

export interface ConnectivityState {
  isOnline: boolean;
  lastCheck: string;
}

export async function checkConnectivity(): Promise<boolean> {
  if (!navigator.onLine) return false;

  try {
    const { data, error } = await supabase
      .from('_supabase_keepalive')
      .select('id')
      .limit(1)
      .abortSignal(AbortSignal.timeout(3000));

    const isOnline = !error && data !== null;
    await set(CONNECTIVITY_KEY, {
      isOnline,
      lastCheck: new Date().toISOString(),
    } as ConnectivityState);
    return isOnline;
  } catch {
    await set(CONNECTIVITY_KEY, {
      isOnline: false,
      lastCheck: new Date().toISOString(),
    } as ConnectivityState);
    return false;
  }
}

export function onConnectivityChanged(
  callback: (online: boolean) => void
): () => void {
  const handleOnline = () => callback(true);
  const handleOffline = () => callback(false);

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
}

export async function getLastKnownConnectivity(): Promise<ConnectivityState | null> {
  try {
    const result = await get<ConnectivityState>(CONNECTIVITY_KEY);
    return result ?? null;
  } catch {
    return null;
  }
}
