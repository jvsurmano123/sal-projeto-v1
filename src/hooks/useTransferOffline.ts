import { useEffect, useState } from 'react';
import { PastoService } from '../services/pastoService';
import { checkConnectivity } from '../utils/offline';

export function useTransferOffline() {
  const [isOnline, setIsOnline] = useState(true);
  const [cacheReady, setCacheReady] = useState(false);
  const [cacheAge, setCacheAge] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const online = await checkConnectivity();
      if (mounted) {
        setIsOnline(online);
      }

      // Verificar idade do cache
      const age = await PastoService.getCacheAge();
      if (mounted) {
        setCacheAge(age);
      }

      // Se online e cache vazio ou antigo, pré-carregar
      if (online) {
        const isStale = await PastoService.isCacheStale();
        if (isStale || age === null) {
          try {
            await PastoService.listarDisponiveis();
            if (mounted) {
              setCacheReady(true);
            }
          } catch (err) {
            console.warn('Erro ao pré-carregar cache de pastos:', err);
          }
        } else {
          if (mounted) {
            setCacheReady(true);
          }
        }
      } else {
        // Offline: verificar se tem cache
        const cached = await PastoService.listarDisponiveisOffline();
        if (mounted) {
          setCacheReady(cached.length > 0);
        }
      }
    };

    init();

    return () => {
      mounted = false;
    };
  }, []);

  return {
    isOnline,
    cacheReady,
    cacheAge,
  };
}
