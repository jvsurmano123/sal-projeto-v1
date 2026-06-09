import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';

export const authService = {
  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },

  async signUp(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return data;
  },

  async createFarm(name: string, ownerId: string) {
    const { data, error } = await supabase
      .from('farms')
      .insert({ name, owner_id: ownerId })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async upsertProfile(profile: Partial<Profile>) {
    const { error } = await supabase.from('profiles').upsert(profile);
    if (error) throw error;
  },

  async getFarmById(farmId: string) {
    const { data, error } = await supabase
      .from('farms')
      .select('id, name')
      .eq('id', farmId);
    if (!error && data && data.length > 0) return data[0];
    return null;
  }
};
