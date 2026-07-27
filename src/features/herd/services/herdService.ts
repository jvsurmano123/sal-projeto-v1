import { supabase } from '@/lib/supabase';

interface LotInput {
  name: string;
  animal_count: number;
  pasture_id: string | null;
  supplement_id: string | null;
  animal_category?: string;
  animal_sex?: string;
  average_weight_kg?: number;
  farm_id: string;
  breed_ids?: string[];
}

export const herdService = {
  async create(farmId: string, lotData: Omit<LotInput, 'farm_id'>) {
    const cleanData = {
      ...lotData,
      farm_id: farmId,
      pasture_id: lotData.pasture_id === '' ? null : lotData.pasture_id,
      supplement_id: lotData.supplement_id === '' ? null : lotData.supplement_id,
    };

    const { error } = await supabase.from('lots').insert(cleanData);
    if (error) throw error;
  },

  async update(lotId: string, lotData: Partial<Omit<LotInput, 'farm_id'>>) {
    // Strip joined objects (pastures, supplements) before update
    const { pastures: _p, supplements: _s, ...cleanData } = lotData as any;

    const sanitized: Record<string, any> = { ...cleanData };
    if (sanitized.pasture_id === '') sanitized.pasture_id = null;
    if (sanitized.supplement_id === '') sanitized.supplement_id = null;

    const { error } = await supabase.from('lots').update(sanitized).eq('id', lotId);
    if (error) throw error;
  },

  async delete(lotId: string) {
    const { error } = await supabase.from('lots').delete().eq('id', lotId);
    if (error) throw error;
  },

  async createBulk(farmId: string, lotsData: Omit<LotInput, 'farm_id'>[]) {
    const validLots = lotsData.filter(
      (l) => l.name && l.pasture_id && l.animal_count && l.animal_count > 0
    );

    if (validLots.length === 0) {
      throw new Error('Preencha os dados básicos (Nome, Pasto e Qtd) de pelo menos um lote.');
    }

    const lotsToInsert = validLots.map((l) => ({
      ...l,
      farm_id: farmId,
      pasture_id: l.pasture_id === '' ? null : l.pasture_id,
      supplement_id: l.supplement_id === '' ? null : l.supplement_id,
    }));

    const { error } = await supabase.from('lots').insert(lotsToInsert);
    if (error) throw error;
  },
};
