import { supabase } from '@/lib/supabase';
import { chamarRpc, exigirInternet, type RespostaRpc } from '@/lib/acoesOnline';
import type { Profile } from '@/types';

/**
 * Ações de equipe e convites.
 *
 * Todas exigem internet: offline, lançam "Precisa de internet..." em vez de
 * entrar numa fila (a fila antiga de 'user' nunca era processada).
 */

/** Convite como vem da tabela `convites` (contrato, seção 5). */
export interface Convite {
  id: string;
  farm_id: string;
  token: string;
  role: Profile['role'];
  /** E-mail a quem o convite se destina (obrigatório para admin/capataz/controlador). */
  email?: string | null;
  created_by: string | null;
  created_at: string;
  expira_em: string;
  usado_por: string | null;
  usado_em: string | null;
  revogado_em: string | null;
}

export interface RespostaCriarConvite extends RespostaRpc {
  token: string;
  expira_em: string;
  email?: string | null;
}

const ACAO_EQUIPE = 'alterar a equipe';

export const usersService = {
  /** Atualiza o cargo de um membro da equipe via RPC. */
  async updateRole(userId: string, newRole: Profile['role']) {
    return chamarRpc(
      'atualizar_cargo_membro',
      { p_user_id: userId, p_novo_cargo: newRole },
      { acao: ACAO_EQUIPE, mensagemPadrao: 'Erro ao atualizar cargo' },
    );
  },

  /** Remove um membro da equipe via RPC. */
  async removeMember(userId: string) {
    return chamarRpc(
      'remover_membro_equipe',
      { p_user_id: userId },
      { acao: ACAO_EQUIPE, mensagemPadrao: 'Erro ao remover membro' },
    );
  },

  /** Vincula um retiro a um capataz (foreman). */
  async addRetiro(profileId: string, retiroId: string) {
    exigirInternet(ACAO_EQUIPE);
    const { error } = await supabase
      .from('retiro_capatazes')
      .insert([{ profile_id: profileId, retiro_id: retiroId }]);
    if (error) throw error;
  },

  /**
   * Remove o vínculo de um retiro com um capataz, pelo par (capataz, retiro).
   * Antes usava o `id` do vínculo, que a lista da equipe não carregava: o
   * delete ia com `undefined` e sempre falhava.
   */
  async removeRetiro(profileId: string, retiroId: string) {
    exigirInternet(ACAO_EQUIPE);
    const { data, error } = await supabase
      .from('retiro_capatazes')
      .delete()
      .eq('profile_id', profileId)
      .eq('retiro_id', retiroId)
      .select('retiro_id');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('Vínculo não encontrado ou sem permissão para removê-lo.');
    }
  },

  // ─── Convites ─────────────────────────────────────────────────────────────

  /**
   * Cria um convite para a fazenda do admin logado (RPC `criar_convite`).
   * `email` vincula o convite a uma pessoa (obrigatório para admin, capataz e controlador).
   */
  async criarConvite(role: Profile['role'], validadeDias: number, email?: string): Promise<RespostaCriarConvite> {
    const params: Record<string, unknown> = { p_role: role, p_validade_dias: validadeDias };
    if (email) params.p_email = email;
    return chamarRpc<RespostaCriarConvite>(
      'criar_convite',
      params,
      { acao: 'criar convites', mensagemPadrao: 'Não foi possível criar o convite.' },
    );
  },

  /** Revoga um convite ainda não usado (RPC `revogar_convite`). */
  async revogarConvite(conviteId: string) {
    return chamarRpc(
      'revogar_convite',
      { p_convite_id: conviteId },
      { acao: 'revogar convites', mensagemPadrao: 'Não foi possível revogar o convite.' },
    );
  },

  /** Convites ativos da fazenda: não usados, não revogados e dentro da validade. */
  async listarConvitesAtivos(farmId: string): Promise<Convite[]> {
    exigirInternet('ver os convites');
    const { data, error } = await supabase
      .from('convites')
      .select('*')
      .eq('farm_id', farmId)
      .is('usado_em', null)
      .is('revogado_em', null)
      .gt('expira_em', new Date().toISOString())
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as Convite[];
  },
};
