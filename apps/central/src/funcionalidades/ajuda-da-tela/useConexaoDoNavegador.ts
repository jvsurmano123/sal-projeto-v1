import { useSyncExternalStore } from 'react';

function observar(aoMudar: () => void) {
  window.addEventListener('online', aoMudar);
  window.addEventListener('offline', aoMudar);
  return () => {
    window.removeEventListener('online', aoMudar);
    window.removeEventListener('offline', aoMudar);
  };
}

function conexaoAgora(): 'online' | 'offline' {
  return window.navigator.onLine ? 'online' : 'offline';
}

export function useConexaoDoNavegador(): 'online' | 'offline' {
  return useSyncExternalStore(observar, conexaoAgora, () => 'online');
}
