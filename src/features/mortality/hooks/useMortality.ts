import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { mortalityService } from '../services/mortalityService';
import type { DeathRecord, DeathInput, Profile } from '../../../types';

interface UseMortalityOptions {
  profile: Profile | null;
}

export function useMortality({ profile }: UseMortalityOptions) {
  const [deaths, setDeaths] = useState<DeathRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const farmId = profile?.farm_id;

  useEffect(() => {
    if (!farmId) {
      setDeaths([]);
      return;
    }
    setLoading(true);
    setError(null);
    mortalityService.listDeaths(farmId)
      .then((data) => {
        setDeaths(data);
      })
      .catch((err) => {
        console.error('Erro ao carregar mortes:', err);
        setError(err.message || 'Erro ao carregar histórico de mortes');
        toast.error('Erro ao carregar histórico de mortes');
      })
      .finally(() => {
        setLoading(false);
      });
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
        setLoading(true);
        setError(null);
        try {
          const data = await mortalityService.listDeaths(profile.farm_id);
          setDeaths(data);
        } catch (err) {
          console.error('Erro ao recarregar mortes:', err);
        } finally {
          setLoading(false);
        }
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
        setLoading(true);
        setError(null);
        try {
          const data = await mortalityService.listDeaths(profile.farm_id);
          setDeaths(data);
        } catch (err) {
          console.error('Erro ao recarregar mortes:', err);
        } finally {
          setLoading(false);
        }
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
