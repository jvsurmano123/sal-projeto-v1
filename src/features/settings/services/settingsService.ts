import { supabase } from '../../../lib/supabase';
import { exigirInternet } from '@/lib/acoesOnline';

interface FarmSettingsData {
  bag_weight_kg: number;
  vehicle_capacity_kg: number;
}

interface ProfileUpdateData {
  full_name: string;
}

/**
 * Configurações da fazenda e do perfil.
 *
 * Todas as ações exigem internet ("Precisa de internet..."): a fila offline
 * antiga de 'setting' nunca era processada e as mudanças sumiam.
 *
 * Criar fazenda e entrar por convite ficam em `features/auth/services/conviteService`
 * (RPCs `criar_fazenda` e `aceitar_convite`). O app não altera `profiles.role`
 * nem `profiles.farm_id` diretamente.
 */
export const settingsService = {
  /**
   * Atualiza configurações logísticas da fazenda (bag_weight_kg, vehicle_capacity_kg).
   * Apenas admin pode atualizar — a RLS garante; aqui confirmamos que a linha mudou.
   */
  async updateFarmSettings(farmId: string, data: FarmSettingsData): Promise<void> {
    exigirInternet('salvar as configurações');

    const { data: alteradas, error } = await supabase
      .from('farms')
      .update({
        bag_weight_kg: data.bag_weight_kg,
        vehicle_capacity_kg: data.vehicle_capacity_kg,
      })
      .eq('id', farmId)
      .select('id');

    if (error) throw error;
    if (!alteradas || alteradas.length === 0) {
      throw new Error('Sem permissão para alterar as configurações da fazenda.');
    }
  },

  /** Atualiza o nome do perfil (único campo de `profiles` que o app altera, junto com o tema). */
  async updateProfile(profileId: string, data: ProfileUpdateData): Promise<void> {
    exigirInternet('atualizar o perfil');

    const { error } = await supabase
      .from('profiles')
      .update({ full_name: data.full_name.trim() })
      .eq('id', profileId);

    if (error) throw error;
  },
};
