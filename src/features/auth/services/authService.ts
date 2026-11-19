import { supabase } from '@/lib/supabase';
import { atualizarPerfilLocal } from '../usuarioLocal';
import type { ResultadoLimpeza } from '@/lib/limparDadosLocais';
import { aguardarEncerramento, encerrarSessaoLocal } from '../encerrarSessaoLocal';
import type { Profile } from '@/types';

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
    // Não entra enquanto a limpeza de quem saiu ainda está rodando (#12).
    await aguardarEncerramento();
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
   *
   * Devolve o resultado da limpeza. Se `ok` for `false` (ex.: outra aba
   * segurando o banco local) NÃO navega para o login: quem chama avisa para
   * fechar as outras abas e tentar de novo (#17).
   */
  async sair(opcoes: { redirecionar?: boolean } = {}): Promise<ResultadoLimpeza> {
    try {
      const { error } = await supabase.auth.signOut();
      // Sem internet o signOut global falha; encerra ao menos a sessão local.
      if (error) await supabase.auth.signOut({ scope: 'local' });
    } catch {
      /* segue para a limpeza local de qualquer forma */
    }
    const limpeza = await encerrarSessaoLocal();
    if (limpeza.ok && opcoes.redirecionar !== false) window.location.href = '/login';
    return limpeza;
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
   * Busca o perfil no servidor e grava no usuário local (sem expiração).
   * Usado depois de criar fazenda ou aceitar convite: o `useAuth` abre com o
   * usuário local, então ele precisa estar atualizado antes de recarregar a página.
   */
  async recarregarPerfil(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (error || !data) return null;
    const perfil = data as Profile;
    // O useAuth abre com o usuário local (sem expiração): atualiza o perfil lá.
    await atualizarPerfilLocal(perfil);
    return perfil;
  },
};
