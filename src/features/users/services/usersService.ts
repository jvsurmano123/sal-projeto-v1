import { supabase } from '@/lib/supabase';
import { addToQueue } from '@/lib/offlineQueue';
import type { Profile } from '@/types';

export const usersService = {
  /**
   * Atualiza o cargo de um membro da equipe via RPC.
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async updateRole(userId: string, newRole: Profile['role']) {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('user', 'upsert', {
        action: 'updateRole',
        userId,
        newRole,
      });
      return;
    }

    // Online: executa diretamente via RPC
    const { data, error } = await supabase.rpc('atualizar_cargo_membro', {
      p_user_id: userId,
      p_novo_cargo: newRole
    });
    if (error || (data && !data.success)) throw new Error(data?.message || 'Erro ao atualizar cargo');
    return data;
  },

  /**
   * Remove um membro da equipe via RPC.
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async removeMember(userId: string) {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('user', 'delete', { action: 'removeMember', userId });
      return;
    }

    // Online: executa diretamente via RPC
    const { data, error } = await supabase.rpc('remover_membro_equipe', {
      p_user_id: userId
    });
    if (error || (data && !data.success)) throw new Error(data?.message || 'Erro ao remover membro');
    return data;
  },

  /**
   * Adiciona um retiro a um capataz (foreman).
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async addRetiro(profileId: string, retiroId: string) {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('user', 'upsert', {
        action: 'addRetiro',
        profileId,
        retiroId,
      });
      return;
    }

    // Online: insere diretamente no Supabase
    const { error } = await supabase.from('retiro_capatazes').insert([{ profile_id: profileId, retiro_id: retiroId }]);
    if (error) throw error;
  },

  /**
   * Remove um retiro de um capataz.
   * Se estiver offline, enfileira para sincronização posterior.
   */
  async removeRetiro(id: string) {
    // Offline: enfileira a operação
    if (!navigator.onLine) {
      await addToQueue('user', 'delete', { action: 'removeRetiro', id });
      return;
    }

    // Online: deleta diretamente no Supabase
    const { error } = await supabase.from('retiro_capatazes').delete().eq('id', id);
    if (error) throw error;
  }
};
