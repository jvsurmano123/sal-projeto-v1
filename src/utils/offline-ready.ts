import { keys } from 'idb-keyval';

export async function isOfflineReady(): Promise<{ ready: boolean; cachedKeys: number; swActive: boolean }> {
  let swActive = false;
  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    swActive = !!(reg && reg.active);
  }

  let cachedKeys = 0;
  try {
    const allKeys = await keys();
    const dataKeys = allKeys.filter(
      k => typeof k === 'string' && k.startsWith('offline_data_')
    );
    cachedKeys = dataKeys.length;
  } catch {
    cachedKeys = 0;
  }

  return {
    ready: swActive && cachedKeys >= 3,
    cachedKeys,
    swActive,
  };
}
