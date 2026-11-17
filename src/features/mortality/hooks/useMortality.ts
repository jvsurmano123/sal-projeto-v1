import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { cacheOfflineData, getCachedData } from '../../../lib/CacheEngine';
import { mortalityService, mapearMorte } from '../services/mortalityService';
import { EVENTO_DADOS_ENVIADOS } from '@/lib/outbox';
import type { DeathRecord, DeathInput, Profile } from '../../../types';

/** Cache por fazenda: trocar de fazenda não pode mostrar as mortes da outra. */
const chaveCacheMortes = (farmId: string) => `mortes_${farmId}`;

interface UseMortalityOptions {
  profile: Profile | null;
}

export function useMortality({ profile }: UseMortalityOptions) {
  const [deaths, setDeaths] = useState<DeathRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const farmId = profile?.farm_id;

  const loadDeaths = async (online: boolean) => {
    if (!farmId) {
      setDeaths([]);
      return;
    }
    setLoading(true);
    setError(null);

    const cacheKey = chaveCacheMortes(farmId);

    try {
      const cached = await getCachedData<{ data: DeathRecord[] }>(cacheKey);
      if (cached && Array.isArray(cached.data)) {
        setDeaths(cached.data.filter(Boolean).map(mapearMorte));
        if (!online) {
          setLoading(false);
          return;
        }
      }
    } catch {}

    if (online) {
      try {
        const data = await mortalityService.listDeaths(farmId);
        setDeaths(data);
        try {
          await cacheOfflineData(cacheKey, { data, cachedAt: Date.now() });
        } catch {}
      } catch (err: any) {
        console.error('Erro ao carregar mortes:', err);
        const cached = await getCachedData<{ data: DeathRecord[] }>(cacheKey);
        if (cached && Array.isArray(cached.data)) {
          setDeaths(cached.data.filter(Boolean).map(mapearMorte));
        } else {
          setError(err.message || 'Erro ao carregar historico de mortes');
        }
      } finally {
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeaths(navigator.onLine);
  }, [farmId]);

  // Quando a outbox envia lançamentos (inclusive mortes), recarrega o histórico
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const recarregar = () => loadDeaths(navigator.onLine);
    window.addEventListener(EVENTO_DADOS_ENVIADOS, recarregar);
    return () => window.removeEventListener(EVENTO_DADOS_ENVIADOS, recarregar);
    // Mesmo padrão do efeito acima: loadDeaths é recriada a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmId]);

  const registerDeath = async (input: DeathInput): Promise<boolean> => {
    if (!profile?.id || !profile?.farm_id) return false;
    setIsSubmitting(true);
    try {
      const result = await mortalityService.registerDeath(
        profile.farm_id,
        input,
        profile.id,
        profile.full_name,
      );
      // Salva na outbox: a recusa do banco, se vier, aparece em Pendências.
      if (result.offline) toast.info(result.message);
      else toast.success(result.message);
      return true;
    } catch (err: any) {
      // Não salvou no aparelho (outbox cheia, sem espaço…): a mensagem diz o que fazer
      toast.error('Morte não registrada', { description: err?.message || 'Erro ao registrar morte' });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const revertDeath = async (deathId: string): Promise<boolean> => {
    if (!profile?.farm_id) return false;
    setIsSubmitting(true);
    try {
      const result = await mortalityService.revertDeath(deathId);
      if (result.success) {
        toast.success('Morte revertida com sucesso!');
        await loadDeaths(navigator.onLine);
        return true;
      } else {
        toast.error(result.message);
        return false;
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro ao reverter morte');
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    deaths,
    loading,
    error,
    isSubmitting,
    registerDeath,
    revertDeath,
  };
}
