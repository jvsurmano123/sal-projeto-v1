import { supabase } from '@/lib/supabase';
import { cacheOfflineData } from '@/lib/CacheEngine';
import { limparDadosLocais } from '@/lib/limparDadosLocais';
import type { Profile } from '@/types';
import { marcarSaidaVoluntaria } from './donoDadosLocais';

/**
 * Busca o perfil com os retiros do capataz (`retiro_ids`), usados para filtrar
 * pastos e aprovações. Se o vínculo não puder ser lido, devolve o perfil simples.
 */
export async function buscarPerfil(userId: string): Promise<Profile | null> {
  const completo = await supabase
    .from('profiles')
    .select('*, retiro_capatazes(retiro_id)')
    .eq('id', userId)
    .single();
  if (!completo.error && completo.data) {
    const { retiro_capatazes, ...resto } = completo.data as Record<string, unknown> & {
      retiro_capatazes?: { retiro_id: string }[] | null;
    };
    return { ...(resto as unknown as Profile), retiro_ids: (retiro_capatazes ?? []).map((rc) => rc.retiro_id) };
  }
  const simples = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (simples.error || !simples.data) return null;
  return simples.data as Profile;
}

/** Dados do formulário de cadastro. */
export interface DadosCadastro {
  email: string;
  password: string;
  fullName: string;
  /** Nome da fazenda nova (ignorado quando há convite). */
  farmName?: string;
  /** Token do link `/convite/<token>`. */
  inviteToken?: string | null;
}

export interface DadosMetadataCadastro {
  full_name: string;
  invite_token?: string;
  farm_name?: string;
}

/**
 * Monta o `options.data` do `signUp`, lido pelo trigger `handle_new_user`
 * (contrato, seção 5):
 * - `full_name` vai para o perfil;
 * - com `invite_token`, a pessoa entra na fazenda do convite com o papel do convite;
 * - senão, com `farm_name`, cria a fazenda e vira admin dela.
 *
 * Convite e fazenda nova são exclusivos: com convite, `farm_name` não é enviado.
 * Campos vazios não são enviados.
 */
export function montarDadosCadastro(
  dados: Pick<DadosCadastro, 'fullName' | 'farmName' | 'inviteToken'>,
): DadosMetadataCadastro {
  const resultado: DadosMetadataCadastro = { full_name: dados.fullName.trim() };
  const token = dados.inviteToken?.trim();
  const fazenda = dados.farmName?.trim();
  if (token) {
    resultado.invite_token = token;
  } else if (fazenda) {
    resultado.farm_name = fazenda;
  }
  return resultado;
}

export const authService = {
  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },

  /**
   * Encerra a sessão e apaga os dados locais do app (IndexedDB, filas offline,
   * localStorage e caches de dados do service worker).
   *
   * Quem chama deve avisar antes se houver registros não enviados
   * (`contarPendentesDeSync`), porque eles são apagados junto.
   */
  async sair(opcoes: { redirecionar?: boolean } = {}): Promise<void> {
    // O SIGNED_OUT que vem a seguir é desta saída (o useAuth não trata como sessão expirada).
    marcarSaidaVoluntaria();
    try {
      const { error } = await supabase.auth.signOut();
      // Sem internet o signOut global falha; encerra ao menos a sessão local.
      if (error) await supabase.auth.signOut({ scope: 'local' });
    } catch {
      /* segue para a limpeza local de qualquer forma */
    }
    await limparDadosLocais();
    if (opcoes.redirecionar !== false) window.location.href = '/login';
  },

  async signUp(dados: DadosCadastro) {
    const { data, error } = await supabase.auth.signUp({
      email: dados.email.trim(),
      password: dados.password,
      options: { data: montarDadosCadastro(dados) },
    });
    if (error) throw error;
    return data;
  },

  /**
   * Busca o perfil no servidor e grava no cache offline.
   * Usado depois de criar fazenda ou aceitar convite: o `useAuth` lê o cache
   * primeiro, então ele precisa estar atualizado antes de recarregar a página.
   */
  async recarregarPerfil(userId: string): Promise<Profile | null> {
    const perfil = await buscarPerfil(userId);
    if (!perfil) return null;
    try {
      await cacheOfflineData(`profile_${userId}`, perfil);
    } catch {
      /* cache indisponível: o useAuth busca online */
    }
    return perfil;
  },
};
