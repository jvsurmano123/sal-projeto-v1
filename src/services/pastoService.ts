import { supabase } from '../lib/supabase';
import type { Pasture, PastureDisponivel } from '../types';

export interface PastoBloqueadoInfo {
  bloqueado: boolean;
  bloqueadoPor?: string;
  expiraEm?: string;
}

export const PastoService = {
  async listarDisponiveis(): Promise<PastureDisponivel[]> {
    const { data, error } = await supabase.rpc('listar_pastures_disponiveis');
    if (error) throw error;
    return (data || []) as PastureDisponivel[];
  },

  async obterPasto(id: string): Promise<Pasture | null> {
    const { data, error } = await supabase
      .from('pastures')
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data as Pasture | null;
  },

  async verificarBloqueio(pastureId: string): Promise<PastoBloqueadoInfo> {
    const { data, error } = await supabase
      .from('pasture_bloqueios')
      .select('usuario_nome, expira_em')
      .eq('pasture_id', pastureId)
      .gt('expira_em', new Date().toISOString())
      .maybeSingle();
    if (error) throw error;
    if (!data) return { bloqueado: false };
    return {
      bloqueado: true,
      bloqueadoPor: data.usuario_nome,
      expiraEm: data.expira_em,
    };
  },

  async criarBloqueio(
    pastureId: string,
    usuarioId: string,
    usuarioNome: string
  ): Promise<{ success: boolean; code?: string; message?: string }> {
    const { data, error } = await supabase.rpc('criar_bloqueio_pasture', {
      p_pasture_id: pastureId,
      p_usuario_id: usuarioId,
      p_usuario_nome: usuarioNome,
    });
    if (error) throw error;
    return data as { success: boolean; code?: string; message?: string };
  },

  async removerBloqueio(
    pastureId: string,
    usuarioId: string
  ): Promise<void> {
    const { data, error } = await supabase.rpc('remover_bloqueio_pasture', {
      p_pasture_id: pastureId,
      p_usuario_id: usuarioId,
    });
    if (error) throw error;
    return data;
  },
};
