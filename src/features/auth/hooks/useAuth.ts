/**
 * useAuth — sessão e perfil do usuário, pensado para dias sem sinal.
 *
 * Regras:
 * 1. Na abertura, lê o usuário local (`usuarioLocal.ts`, sem expiração) e
 *    libera o app na hora com ele. O online roda depois, em segundo plano.
 * 2. Só desloga (zera sessão/perfil e apaga TODOS os dados locais, como o botão
 *    "Sair": `encerrarSessaoLocal`) quando:
 *    - o supabase-js emite `SIGNED_OUT` (logout ou refresh token recusado); ou
 *    - `getSession()` volta erro NÃO retryable (servidor recusou a sessão); ou
 *    - o supabase-js não tem sessão guardada E a internet responde (dá para
 *      entrar de novo na hora).
 *    Erro retryable ou exceção de rede = continua com o usuário local.
 * 3. Eventos com sessão `null` (ex.: `INITIAL_SESSION` sem rede) são ignorados
 *    quando há usuário local; só `SIGNED_OUT` desloga.
 * 4. Sessão válida online → atualiza o snapshot e baixa o perfil (com os
 *    retiros do capataz), gravando no usuário local.
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { getCachedData } from '@/lib/CacheEngine';
import { temInternetDeVerdade } from '@/lib/rede';
import { garantirSessaoPronta, EVENTO_SESSAO_PRONTA } from '@/lib/sessaoPronta';
import type { Profile } from '@/types';
import { encerrarSessaoLocal } from '../encerrarSessaoLocal';
import {
  lerUsuarioLocal,
  salvarUsuarioLocal,
  atualizarPerfilLocal,
  type UsuarioLocal,
} from '../usuarioLocal';

/** Chave antiga (duplicava a sessão do supabase-js). Só lida uma vez, na migração. */
const CHAVE_SESSAO_ANTIGA = 'sb-session';

export interface EstadoAuth {
  session: Session | null;
  profile: Profile | null;
  /** `true` só até decidir se há usuário (local ou online). */
  loading: boolean;
  /**
   * `true` quando há sessão mas o perfil não está no aparelho e não deu para
   * baixar (sem internet ou servidor sem perfil). A tela deve pedir conexão.
   */
  perfilIndisponivel: boolean;
  /** Baixa o perfil do servidor e atualiza o usuário local (sem rede: mantém o atual). */
  fetchProfile: (userId: string) => Promise<void>;
  /** Renova a sessão (se houver internet) e tenta baixar o perfil de novo. */
  tentarBaixarPerfil: () => Promise<void>;
}

type LinhaPerfil = Profile & { retiro_capatazes?: { retiro_id: string }[] | null };

/** Busca o perfil (com retiros do capataz). `null` se não veio. Rejeita em falha de rede. */
async function buscarPerfilNoServidor(userId: string): Promise<Profile | null> {
  let { data, error } = await supabase
    .from('profiles')
    .select('*, retiro_capatazes(retiro_id)')
    .eq('id', userId)
    .single();

  // Servidor respondeu com erro de consulta (ex.: relação indisponível): tenta só o perfil.
  // PGRST116 = nenhuma linha (perfil não existe) — não adianta repetir.
  const codigo = (error as { code?: string } | null)?.code;
  if (error && codigo && codigo !== 'PGRST116') {
    ({ data, error } = await supabase.from('profiles').select('*').eq('id', userId).single());
  }

  if (error || !data) {
    if (error) console.warn('[useAuth] Não foi possível baixar o perfil:', error);
    return null;
  }

  const { retiro_capatazes, ...resto } = data as LinhaPerfil;
  const perfil: Profile = { ...(resto as Profile) };
  if (Array.isArray(retiro_capatazes)) {
    perfil.retiro_ids = retiro_capatazes.map((rc) => rc.retiro_id);
  }
  return perfil;
}

/** Migração: a sessão ficava duplicada em `sb-session`. Usa como semente e apaga. */
async function migrarSessaoAntiga(): Promise<UsuarioLocal | null> {
  let antiga: Session | null = null;
  try {
    const bruto = localStorage.getItem(CHAVE_SESSAO_ANTIGA);
    if (bruto) antiga = JSON.parse(bruto) as Session;
  } catch {
    /* chave corrompida: só apaga */
  }
  try {
    localStorage.removeItem(CHAVE_SESSAO_ANTIGA);
  } catch {
    /* silencioso */
  }
  if (!antiga?.user?.id) return null;

  let perfil: Profile | null = null;
  try {
    perfil = await getCachedData<Profile>(`profile_${antiga.user.id}`);
  } catch {
    /* sem cache: o perfil vem online */
  }
  await salvarUsuarioLocal(antiga, perfil ?? null);
  return lerUsuarioLocal();
}

export function useAuth(): EstadoAuth {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [perfilIndisponivel, setPerfilIndisponivel] = useState(false);

  // Espelhos para callbacks assíncronos (evitam closures velhas).
  const uidRef = useRef<string | null>(null);
  const profileRef = useRef<Profile | null>(null);
  /** Muda a cada logout: respostas que chegarem depois são descartadas. */
  const geracaoRef = useRef(0);
  const montadoRef = useRef(true);
  /** Usuário cujo perfil já foi baixado nesta abertura do app. */
  const perfilBaixadoDeRef = useRef<string | null>(null);
  const buscaPerfilRef = useRef<Promise<void> | null>(null);

  const definirPerfil = useCallback((perfil: Profile | null) => {
    profileRef.current = perfil;
    if (montadoRef.current) setProfile(perfil);
  }, []);

  const deslogar = useCallback(() => {
    geracaoRef.current += 1;
    uidRef.current = null;
    perfilBaixadoDeRef.current = null;
    buscaPerfilRef.current = null;
    profileRef.current = null;
    if (montadoRef.current) {
      setSession(null);
      setProfile(null);
      setPerfilIndisponivel(false);
      setLoading(false);
    }
    // Logout forçado também limpa o aparelho (fila, caches, pacote de campo): #12.
    void encerrarSessaoLocal();
  }, []);

  /** Baixa o perfil; sem rede ou sem perfil, marca indisponível só se não houver um no aparelho. */
  const baixarPerfil = useCallback(
    (userId: string): Promise<void> => {
      if (buscaPerfilRef.current) return buscaPerfilRef.current;
      const geracao = geracaoRef.current;

      const busca = (async () => {
        if (montadoRef.current) setPerfilIndisponivel(false);
        let perfil: Profile | null = null;
        try {
          perfil = await buscarPerfilNoServidor(userId);
        } catch (err) {
          console.warn('[useAuth] Sem rede para baixar o perfil:', err);
        }
        if (geracao !== geracaoRef.current || uidRef.current !== userId) return;

        if (perfil) {
          perfilBaixadoDeRef.current = userId;
          definirPerfil(perfil);
          await atualizarPerfilLocal(perfil);
        } else if (!profileRef.current && montadoRef.current) {
          setPerfilIndisponivel(true);
        }
      })().finally(() => {
        if (buscaPerfilRef.current === busca) buscaPerfilRef.current = null;
      });

      buscaPerfilRef.current = busca;
      return busca;
    },
    [definirPerfil],
  );

  /** Sessão válida vinda do supabase-js: atualiza estado e snapshot, baixa o perfil se preciso. */
  const aplicarSessao = useCallback(
    (nova: Session): Promise<void> => {
      const trocouUsuario = uidRef.current !== nova.user.id;
      uidRef.current = nova.user.id;
      if (trocouUsuario) {
        perfilBaixadoDeRef.current = null;
        buscaPerfilRef.current = null;
        definirPerfil(null);
      }
      if (montadoRef.current) {
        setSession(nova);
        setLoading(false);
      }
      void salvarUsuarioLocal(nova, trocouUsuario ? null : undefined);

      if (perfilBaixadoDeRef.current === nova.user.id) return Promise.resolve();
      return baixarPerfil(nova.user.id);
    },
    [baixarPerfil, definirPerfil],
  );

  useEffect(() => {
    montadoRef.current = true;
    let cancelado = false;

    const iniciar = async () => {
      // ── 1. Usuário local (sem rede, sem expiração) ───────────────
      let local = await lerUsuarioLocal();
      if (!local) local = await migrarSessaoAntiga();
      else {
        try {
          localStorage.removeItem(CHAVE_SESSAO_ANTIGA);
        } catch {
          /* silencioso */
        }
      }
      if (cancelado) return;

      if (local && uidRef.current === null) {
        uidRef.current = local.session.user.id;
        profileRef.current = local.perfil;
        setSession(local.session);
        setProfile(local.perfil);
        setLoading(false);
      }

      // ── 2. Online em segundo plano ──────────────────────────────
      let resultado: Awaited<ReturnType<typeof supabase.auth.getSession>>;
      try {
        resultado = await supabase.auth.getSession();
      } catch (err) {
        console.warn('[useAuth] getSession falhou (rede); mantendo o usuário local.', err);
        if (!cancelado) aoFicarSemSessaoOnline();
        return;
      }
      if (cancelado) return;

      const { data, error } = resultado;
      if (error) {
        if (isAuthRetryableFetchError(error)) {
          // Sem rede para renovar o token: o auth-js mantém a sessão guardada.
          aoFicarSemSessaoOnline();
        } else {
          // Servidor recusou (ex.: refresh_token_not_found): logout de verdade.
          deslogar();
        }
        return;
      }

      if (data.session) {
        await aplicarSessao(data.session);
        return;
      }

      // Sem erro e sem sessão: o supabase-js não tem sessão guardada.
      if (!uidRef.current) {
        setLoading(false);
        return;
      }
      // Há usuário local, mas não há como sincronizar. Com internet dá para
      // entrar de novo agora; sem internet, segue trabalhando com o local.
      if (await temInternetDeVerdade()) {
        if (!cancelado) deslogar();
      } else if (!cancelado) {
        aoFicarSemSessaoOnline();
      }
    };

    /** Sem resposta online: mantém o local e, se não houver perfil, avisa. */
    const aoFicarSemSessaoOnline = () => {
      setLoading(false);
      if (uidRef.current && !profileRef.current) setPerfilIndisponivel(true);
    };

    void iniciar();

    // ── 3. Eventos do supabase-js ──────────────────────────────────
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evento, novaSessao) => {
      if (evento === 'SIGNED_OUT') {
        deslogar();
        return;
      }
      if (!novaSessao) {
        // Ex.: INITIAL_SESSION null sem rede. Com usuário local, ignora.
        return;
      }
      // Não chamar o supabase dentro do callback (o lock do auth está preso):
      // adia para a próxima volta do event loop.
      setTimeout(() => {
        if (!cancelado) void aplicarSessao(novaSessao);
      }, 0);
    });

    // ── 4. Reconexão: renova o token; com sessão pronta, atualiza o perfil ──
    const aoVoltarInternet = () => {
      void garantirSessaoPronta();
    };
    const aoSessaoPronta = () => {
      const uid = uidRef.current;
      if (uid && perfilBaixadoDeRef.current !== uid) void baixarPerfil(uid);
    };
    window.addEventListener('online', aoVoltarInternet);
    window.addEventListener(EVENTO_SESSAO_PRONTA, aoSessaoPronta);

    return () => {
      cancelado = true;
      montadoRef.current = false;
      subscription.unsubscribe();
      window.removeEventListener('online', aoVoltarInternet);
      window.removeEventListener(EVENTO_SESSAO_PRONTA, aoSessaoPronta);
    };
  }, [aplicarSessao, baixarPerfil, deslogar]);

  const fetchProfile = useCallback(
    async (userId: string) => {
      if (uidRef.current !== userId) return;
      perfilBaixadoDeRef.current = null;
      await baixarPerfil(userId);
    },
    [baixarPerfil],
  );

  const tentarBaixarPerfil = useCallback(async () => {
    const uid = uidRef.current;
    if (!uid) return;
    const pronta = await garantirSessaoPronta();
    if (uidRef.current !== uid) return;
    if (!pronta) {
      // Sem internet (ou sessão recusada): nada a baixar agora.
      if (montadoRef.current && !profileRef.current) setPerfilIndisponivel(true);
      return;
    }
    perfilBaixadoDeRef.current = null;
    await baixarPerfil(uid);
  }, [baixarPerfil]);

  return { session, profile, loading, perfilIndisponivel, fetchProfile, tentarBaixarPerfil };
}
