import { supabase } from '@/lib/supabase';

export const supplementsService = {
  async create(farmId: string, name: string, consumptionGDay: number) {
    const { error } = await supabase.from('supplements').insert({
      name,
      consumption_g_day: consumptionGDay,
      farm_id: farmId
    });
    if (error) throw error;
  },

  async delete(id: string) {
    const { error } = await supabase.from('supplements').delete().eq('id', id);
    if (error) throw error;
  }
};
