import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { breedService } from '../services/breedService';
import type { Breed } from '@/types';

export function useBreeds(farmId: string) {
  const [breeds, setBreeds] = useState<Breed[]>([]);
  const [loading, setLoading] = useState(false);

  const loadBreeds = useCallback(async () => {
    if (!farmId) return;
    setLoading(true);
    try {
      const data = await breedService.getBreeds(farmId);
      setBreeds(data);
    } catch (err: any) {
      toast.error('Erro ao carregar raças: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [farmId]);

  useEffect(() => {
    loadBreeds();
  }, [loadBreeds]);

  const createBreed = useCallback(async (name: string) => {
    try {
      await breedService.createBreed(farmId, name);
      toast.success('Raça adicionada.');
      await loadBreeds();
    } catch (err: any) {
      toast.error('Erro ao adicionar raça: ' + err.message);
      throw err;
    }
  }, [farmId, loadBreeds]);

  const deleteBreed = useCallback(async (id: string) => {
    try {
      await breedService.deleteBreed(id);
      toast.success('Raça removida.');
      await loadBreeds();
    } catch (err: any) {
      toast.error('Erro ao remover raça: ' + err.message);
      throw err;
    }
  }, [loadBreeds]);

  return { breeds, loading, createBreed, deleteBreed, refresh: loadBreeds };
}
