import { supabase } from '../lib/supabase';
import type { Pasture, PastureDisponivel, Retiro } from '../types';
import { checkConnectivity } from '../utils/offline';
import { cacheOfflineData, getCachedData, isDataStale } from '../lib/CacheEngine';

export interface PastoBloqueadoInfo {
  bloqueado: boolean;
  bloqueadoPor?: string;
  expiraEm?: string;
}

const PASTOS_CACHE_KEY = 'pastos_disponiveis';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

interface PastosCacheData {
  pastos: PastureDisponivel[];
  cachedAt: string;
}

export const PastoService = {
  async listarDisponiveis(farmId?: string): Promise<PastureDisponivel[]> {
    const isOnline = await checkConnectivity();

    if (isOnline) {
      try {
        const { data, error } = await supabase.rpc('listar_pastures_disponiveis', {
          p_farm_id: farmId || null,
        });
        if (error) throw error;

        const pastos = (data || []) as PastureDisponivel[];

        // Salvar no cache via CacheEngine unificado
        await cacheOfflineData(PASTOS_CACHE_KEY, {
          pastos,
          cachedAt: new Date().toISOString(),
        } as PastosCacheData, { ttl: CACHE_TTL_MS });

        return pastos;
      } catch (err) {
        console.warn('Erro ao buscar pastos online, usando cache:', err);
        return this.listarDisponiveisOffline(farmId);
      }
    } else {
      return this.listarDisponiveisOffline(farmId);
    }
  },

  async listarDisponiveisOffline(farmId?: string): Promise<PastureDisponivel[]> {
    try {
      const cached = await getCachedData<PastosCacheData>(PASTOS_CACHE_KEY);
      if (cached && cached.pastos) {
        let pastos = cached.pastos;
        if (farmId) {
          pastos = pastos.filter((p) => p.farm_id === farmId);
        }
        return pastos;
      }
      return [];
    } catch (err) {
      console.error('Erro ao buscar pastos do cache:', err);
      return [];
    }
  },

  async getCacheAge(): Promise<number | null> {
    try {
      const entries = await (await import('../lib/CacheEngine')).getAllCachedMetadata();
      const meta = entries.find((e) => e.compoundKey === PASTOS_CACHE_KEY);
      if (!meta) return null;
      return Date.now() - meta.cachedAt;
    } catch {
      return null;
    }
  },

  async isCacheStale(): Promise<boolean> {
    try {
      return await isDataStale(PASTOS_CACHE_KEY, CACHE_TTL_MS);
    } catch {
      return true;
    }
  },

  async obterPasto(id: string): Promise<Pasture | null> {
    // Tenta cache offline primeiro
    const cached = await getCachedData<Pasture>('pasture_by_id', id);
    if (cached) return cached;

    // Fallback para Supabase
    const { data, error } = await supabase
      .from('pastures')
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;

    // Cacheia para uso offline futuro
    if (data) {
      await cacheOfflineData('pasture_by_id', data, { contextKey: id });
    }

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
    usuarioNome: string,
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
    usuarioId: string,
  ): Promise<void> {
    const { data, error } = await supabase.rpc('remover_bloqueio_pasture', {
      p_pasture_id: pastureId,
      p_usuario_id: usuarioId,
    });
    if (error) throw error;
    return data;
  },

  async listarRetiros(farmId: string): Promise<Retiro[]> {
    // Tenta cache offline primeiro
    const cached = await getCachedData<Retiro[]>('retiros_list', farmId);
    if (cached) return cached;

    // Fallback para Supabase
    const { data, error } = await supabase
      .from('retiros')
      .select('*')
      .eq('farm_id', farmId)
      .order('name');
    if (error) throw error;

    // Cacheia para uso offline futuro
    if (data) {
      await cacheOfflineData('retiros_list', data, { contextKey: farmId });
    }

    return data as Retiro[];
  },
};
