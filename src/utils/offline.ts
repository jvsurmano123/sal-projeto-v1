import { get, set } from 'idb-keyval';

const CONNECTIVITY_KEY = 'transfer_connectivity_state';

export interface ConnectivityState {
  isOnline: boolean;
  lastCheck: string;
}

export async function checkConnectivity(): Promise<boolean> {
  const browserOnline = navigator.onLine;
  if (!browserOnline) return false;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const response = await fetch('/health', {
      method: 'HEAD',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const isOnline = response.ok;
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
