import { supabase } from '../lib/supabase';
import type { Pasture, PastureDisponivel, Retiro } from '../types';
import { escopoDe, lerLinha, lerTabela, ordenarPorNome, temPacote, type Escopo } from '../lib/bancoLocal';

export interface PastoBloqueadoInfo {
  bloqueado: boolean;
  bloqueadoPor?: string;
  expiraEm?: string;
}

/**
 * Escopo local (`fazenda:usuário`) de quem está usando o app. Sem `userId`,
 * usa o usuário da sessão salva no aparelho.
 */
async function escopoLocal(farmId?: string | null, userId?: string | null): Promise<Escopo | null> {
  if (!farmId) return null;
  let uid = userId ?? null;
  if (!uid) {
    try {
      const { data } = await supabase.auth.getSession();
      uid = data.session?.user?.id ?? null;
    } catch {
      uid = null;
    }
  }
  return uid ? escopoDe(farmId, uid) : null;
}

/** O aparelho ainda não tem pacote deste escopo, mas tem internet: vale ler do servidor. */
async function semPacoteEOnline(escopo: Escopo): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  return !(await temPacote(escopo));
}

function semEscopo<T extends { escopo?: unknown }>(linha: T): Omit<T, 'escopo'> {
  const copia: Partial<T> = { ...linha };
  delete copia.escopo;
  return copia as Omit<T, 'escopo'>;
}

const comparar = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? '').localeCompare(b ?? '', 'pt-BR', { numeric: true, sensitivity: 'base' });

export const PastoService = {
  /**
   * Pastos para escolher na transferência (resultado de
   * `listar_pastures_disponiveis`), lidos do banco local (pacote de campo).
   * Funciona offline e nunca mistura fazendas: o escopo é `fazenda:usuário`.
   * Só vai ao servidor se o aparelho ainda não recebeu o pacote e está online.
   * O bloqueio e a quantidade são conferidos no servidor na hora de enviar.
   */
  async listarDisponiveis(farmId?: string, userId?: string): Promise<PastureDisponivel[]> {
    const escopo = await escopoLocal(farmId, userId);
    if (!escopo) return [];

    if (await semPacoteEOnline(escopo)) {
      const { data, error } = await supabase.rpc('listar_pastures_disponiveis', { p_farm_id: farmId });
      if (error) throw error;
      return (data || []) as PastureDisponivel[];
    }

    const linhas = await lerTabela('pastos_disponiveis', escopo);
    return linhas
      .filter((p) => p.farm_id === farmId)
      .map((p) => semEscopo(p) as PastureDisponivel)
      .sort((a, b) => comparar(a.retiro_nome, b.retiro_nome) || comparar(a.nome, b.nome));
  },

  /** Pasto pelo id: banco local; sem pacote e online, servidor. */
  async obterPasto(id: string, farmId?: string, userId?: string): Promise<Pasture | null> {
    const escopo = await escopoLocal(farmId, userId);
    if (escopo && !(await semPacoteEOnline(escopo))) {
      const linha = await lerLinha('pastures', escopo, id);
      return linha ? (semEscopo(linha) as Pasture) : null;
    }

    const { data, error } = await supabase.from('pastures').select('*').eq('id', id).single();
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

  /** Retiros da fazenda, por nome: banco local; sem pacote e online, servidor. */
  async listarRetiros(farmId: string, userId?: string): Promise<Retiro[]> {
    const escopo = await escopoLocal(farmId, userId);
    if (!escopo) return [];

    if (await semPacoteEOnline(escopo)) {
      const { data, error } = await supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
      if (error) throw error;
      return (data || []) as Retiro[];
    }

    const linhas = await lerTabela('retiros', escopo);
    return ordenarPorNome(linhas.filter((r) => r.farm_id === farmId).map((r) => semEscopo(r) as Retiro));
  },
};
