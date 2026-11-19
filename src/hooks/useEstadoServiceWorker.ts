import { useSyncExternalStore } from 'react';
import { estadoSw, ouvirEstadoSw, type EstadoSw } from '@/lib/estadoServiceWorker';

/** Estado do shell offline (service worker), sempre atualizado. */
export function useEstadoServiceWorker(): EstadoSw {
  return useSyncExternalStore(ouvirEstadoSw, estadoSw, estadoSw);
}
