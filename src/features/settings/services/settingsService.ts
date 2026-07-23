import { supabase } from '../../../lib/supabase';

interface FarmSettingsData {
  bag_weight_kg: number;
  vehicle_capacity_kg: number;
}

interface ProfileUpdateData {
  full_name: string;
}

/**
 * Service com operações CRUD de configurações da fazenda e perfil.
 */
export const settingsService = {
  /**
   * Atualiza configurações logísticas da fazenda (bag_weight_kg, vehicle_capacity_kg).
   * Apenas admin pode atualizar — RLS no Supabase garante a segurança.
   */
  async updateFarmSettings(farmId: string, data: FarmSettingsData): Promise<void> {
    const { error } = await supabase
      .from('farms')
      .update({
        bag_weight_kg: data.bag_weight_kg,
        vehicle_capacity_kg: data.vehicle_capacity_kg,
      })
      .eq('id', farmId);

    if (error) throw error;
  },

  /**
   * Cria uma nova fazenda e vincula o usuário como admin.
   * Usado no onboarding quando o perfil não tem farm_id.
   */
  async createFarm(ownerId: string, name: string): Promise<void> {
    // 1. Criar fazenda
    const { data: newFarm, error: farmError } = await supabase
      .from('farms')
      .insert([{ name: name.trim(), owner_id: ownerId }])
      .select()
      .single();

    if (farmError) throw farmError;

    // 2. Vincular usuário à fazenda como admin
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ farm_id: newFarm.id, role: 'admin' })
      .eq('id', ownerId);

    if (profileError) throw profileError;
  },

  /**
   * Auto-vincula um perfil a uma fazenda via convite pendente (invite).
   * Usado quando o usuário se cadastra com um ID de fazenda no localStorage.
   */
  async autoLinkInvite(profileId: string, inviteId: string): Promise<boolean> {
    const { error } = await supabase
      .from('profiles')
      .update({ farm_id: inviteId, role: 'cowboy' })
      .eq('id', profileId);

    if (!error) {
      localStorage.removeItem('pending_invite');
      return true;
    }
    return false;
  },

  async updateProfile(profileId: string, data: ProfileUpdateData): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: data.full_name.trim() })
      .eq('id', profileId);

    if (error) throw error;
  },
};
