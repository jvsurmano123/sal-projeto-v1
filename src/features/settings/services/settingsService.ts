import { supabase } from '../../../lib/supabase';
import { addToQueue } from '@/lib/offlineQueue';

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
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async updateFarmSettings(farmId: string, data: FarmSettingsData): Promise<void> {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('setting', 'upsert', {
        entity: 'farms',
        filter: { id: farmId },
        data,
      });
      return;
    }

    // Online: salva diretamente no Supabase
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
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async createFarm(ownerId: string, name: string): Promise<void> {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('setting', 'upsert', {
        entity: 'farms',
        action: 'create',
        data: { owner_id: ownerId, name: name.trim() },
        followUp: { table: 'profiles', update: { farm_id: '__NEW_FARM_ID__', role: 'admin' }, filter: { id: ownerId } },
      });
      return;
    }

    // Online: salva diretamente no Supabase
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
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async autoLinkInvite(profileId: string, inviteId: string): Promise<boolean> {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('setting', 'upsert', {
        entity: 'profiles',
        action: 'autoLinkInvite',
        data: { farm_id: inviteId, role: 'cowboy' },
        filter: { id: profileId },
      });
      return false;
    }

    // Online: salva diretamente no Supabase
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

  /**
   * Atualiza o nome do perfil do usuário.
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async updateProfile(profileId: string, data: ProfileUpdateData): Promise<void> {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('setting', 'upsert', {
        entity: 'profiles',
        action: 'updateProfile',
        data: { full_name: data.full_name.trim() },
        filter: { id: profileId },
      });
      return;
    }

    // Online: salva diretamente no Supabase
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: data.full_name.trim() })
      .eq('id', profileId);

    if (error) throw error;
  },
};
