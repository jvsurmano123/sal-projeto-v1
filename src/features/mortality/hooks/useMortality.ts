import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { cacheOfflineData, getCachedData } from '../../../lib/CacheEngine';
import { mortalityService } from '../services/mortalityService';
import type { DeathRecord, DeathInput, Profile } from '../../../types';

const DEATHS_CACHE_KEY = 'mortes';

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

    const cacheKey = DEATHS_CACHE_KEY;

    try {
      const cached = await getCachedData<{ data: DeathRecord[] }>(cacheKey);
      if (cached && cached.data) {
        setDeaths(cached.data);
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
        if (cached && cached.data) {
          setDeaths(cached.data);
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
      if (result.success) {
        toast.success('Morte registrada com sucesso!');
        await loadDeaths(navigator.onLine);
        return true;
      } else {
        toast.error(result.message);
        return false;
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro ao registrar morte');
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
