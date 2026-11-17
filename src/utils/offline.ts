import { get, set } from 'idb-keyval';
import { temInternetDeVerdade } from '@/lib/rede';

const CONNECTIVITY_KEY = 'transfer_connectivity_state';

export interface ConnectivityState {
  isOnline: boolean;
  lastCheck: string;
}

/**
 * Diz se há internet de verdade (pinga o Supabase com timeout curto; ver
 * `temInternetDeVerdade`). Não usa um arquivo do próprio app porque o service
 * worker responde a ele mesmo offline.
 *
 * O último estado é gravado no IndexedDB só como registro: se a gravação
 * falhar (ex.: armazenamento cheio), o resultado não muda.
 */
export async function checkConnectivity(): Promise<boolean> {
  const online = await temInternetDeVerdade();

  try {
    await set(CONNECTIVITY_KEY, {
      isOnline: online,
      lastCheck: new Date().toISOString(),
    } as ConnectivityState);
  } catch (erro) {
    console.warn('[offline] Não foi possível gravar o estado de conexão:', erro);
  }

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
