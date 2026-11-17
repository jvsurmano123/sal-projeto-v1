import { get, set } from 'idb-keyval';

const CONNECTIVITY_KEY = 'transfer_connectivity_state';

export interface ConnectivityState {
  isOnline: boolean;
  lastCheck: string;
}

/** Grava o último estado conhecido. Falha de armazenamento (cota cheia) não importa aqui. */
async function registrarEstado(isOnline: boolean): Promise<void> {
  try {
    await set(CONNECTIVITY_KEY, { isOnline, lastCheck: new Date().toISOString() } as ConnectivityState);
  } catch {
    /* IndexedDB cheio ou indisponível: o resultado da checagem continua valendo */
  }
}

/**
 * Confere se há internet de verdade (HEAD no manifest, com prazo de 3s).
 *
 * Nunca lança: só a requisição decide online/offline. Antes, a gravação no
 * IndexedDB ficava dentro do mesmo `try` — com o armazenamento cheio, o app
 * "ficava offline", e o `set` do `catch` ainda lançava para quem chamou.
 */
export async function checkConnectivity(): Promise<boolean> {
  if (!navigator.onLine) return false;

  let online: boolean;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    await fetch('/manifest.webmanifest?t=' + Date.now(), {
      method: 'HEAD',
      signal: controller.signal,
    });
    online = true;
  } catch {
    online = false;
  } finally {
    clearTimeout(timeout);
  }

  await registrarEstado(online);
  return online;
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
