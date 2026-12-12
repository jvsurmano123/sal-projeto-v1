import { useSyncExternalStore } from 'react';

function observarConexao(aoMudar: () => void) {
  window.addEventListener('online', aoMudar);
  window.addEventListener('offline', aoMudar);
  return () => {
    window.removeEventListener('online', aoMudar);
    window.removeEventListener('offline', aoMudar);
  };
}

function lerConexao() {
  return window.navigator.onLine;
}

function conexaoNoServidor() {
  return true;
}

export function useEstaOnline(): boolean {
  return useSyncExternalStore(observarConexao, lerConexao, conexaoNoServidor);
}
