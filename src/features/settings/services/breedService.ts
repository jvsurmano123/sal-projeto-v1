import { supabase } from '@/lib/supabase';
import { exigirInternet } from '@/lib/acoesOnline';
import type { Breed } from '@/types';

export const breedService = {
  async getBreeds(farmId: string): Promise<Breed[]> {
    const { data, error } = await supabase
      .from('breeds')
      .select('*')
      .eq('farm_id', farmId)
      .order('name');
    if (error) throw error;
    return data as Breed[];
  },

  async createBreed(farmId: string, name: string): Promise<Breed> {
    exigirInternet('cadastrar raças');
    const { data, error } = await supabase
      .from('breeds')
      .insert({ farm_id: farmId, name: name.trim() })
      .select()
      .single();
    if (error) throw error;
    return data as Breed;
  },

  async deleteBreed(id: string): Promise<void> {
    exigirInternet('remover raças');
    const { error } = await supabase
      .from('breeds')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },
};
