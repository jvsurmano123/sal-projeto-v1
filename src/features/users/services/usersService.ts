import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';

export const usersService = {
  async updateRole(userId: string, newRole: Profile['role']) {
    const { data, error } = await supabase.rpc('atualizar_cargo_membro', {
      p_user_id: userId,
      p_novo_cargo: newRole
    });
    if (error || (data && !data.success)) throw new Error(data?.message || 'Erro ao atualizar cargo');
    return data;
  },

  async removeMember(userId: string) {
    const { data, error } = await supabase.rpc('remover_membro_equipe', {
      p_user_id: userId
    });
    if (error || (data && !data.success)) throw new Error(data?.message || 'Erro ao remover membro');
    return data;
  },

  async addRetiro(profileId: string, retiroId: string) {
    const { error } = await supabase.from('retiro_capatazes').insert([{ profile_id: profileId, retiro_id: retiroId }]);
    if (error) throw error;
  },

  async removeRetiro(id: string) {
    const { error } = await supabase.from('retiro_capatazes').delete().eq('id', id);
    if (error) throw error;
  }
};
