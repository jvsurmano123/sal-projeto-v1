import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { cacheOfflineData, getCachedData } from '@/lib/CacheEngine';
import type { Profile } from '@/types';
import { buscarPerfil } from '../services/authService';
import {
  avisoPendentesDescartados,
  garantirDonoDosDadosLocais,
  tratarSessaoEncerrada,
} from '../services/donoDadosLocais';

const SESSION_STORAGE_KEY = 'sb-session';

/**
 * Confere se os dados locais são de `userId` (troca de usuário no aparelho).
 * Se eram de outra pessoa, já foram apagados; avisa se havia pendências dela.
 */
async function isolarDadosDoUsuario(userId: string): Promise<boolean> {
  try {
    const r = await garantirDonoDosDadosLocais(userId);
    if (r.pendentesDescartados > 0) {
      toast.warning(avisoPendentesDescartados(r.pendentesDescartados), { duration: 10000 });
    }
    return r.trocouDeUsuario;
  } catch (err) {
    console.warn('[useAuth] Não foi possível conferir o dono dos dados locais:', err);
    return false;
  }
}

/** Sessão expirou ou foi revogada sem "Sair": limpa (ou isola, se houver pendências). */
async function aoEncerrarSessao(): Promise<void> {
  try {
    const r = await tratarSessaoEncerrada();
    if (r && !r.limpou && r.pendentes > 0) {
      toast.warning(
        `Sua sessão terminou. Entre de novo com a mesma conta para enviar ${
          r.pendentes === 1 ? 'o registro pendente' : `os ${r.pendentes} registros pendentes`
        }. Se outra pessoa entrar neste aparelho, eles serão descartados.`,
        { duration: 15000 },
      );
    }
  } catch (err) {
    console.warn('[useAuth] Falha ao tratar o fim da sessão:', err);
  }
}

export function useAuth() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const usuarioAtualRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      let resolvedFromCache = false;

      // ── 1. Sessão: tenta carregar do localStorage ────────────
      let localSession: any = null;
      try {
        const raw = localStorage.getItem(SESSION_STORAGE_KEY);
        if (raw) localSession = JSON.parse(raw);
      } catch {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }

      if (!localSession) {
        // Sem sessão local → app não está logado, libera loading
        if (!cancelled) setLoading(false);
      } else {
        // Antes de mostrar qualquer cache ou enviar filas: os dados locais são deste usuário?
        await isolarDadosDoUsuario(localSession.user.id);
        if (cancelled) return;
        usuarioAtualRef.current = localSession.user.id;

        // Tem sessão local → atualiza estado
        setSession(localSession);

        // ── 2. Profile: tenta carregar do CacheEngine ──────────
        try {
          const cachedProfile = await getCachedData<Profile>(
            `profile_${localSession.user.id}`,
          );
          if (cachedProfile && !cancelled) {
            setProfile(cachedProfile);
            resolvedFromCache = true;
            if (!cancelled) setLoading(false);
          }
        } catch {
          // Cache indisponível — segue para tentativa online
        }
      }

      // ── 3. Background: tenta buscar dados online ──────────────
      try {
        const { data: { session: onlineSession }, error: erroSessao } =
          await supabase.auth.getSession();
        if (cancelled) return;

        if (onlineSession) {
          // Sempre espera a conferência (é deduplicada) antes de liberar o perfil,
          // que é o que dispara o envio das filas no App.
          await isolarDadosDoUsuario(onlineSession.user.id);
          if (cancelled) return;
          usuarioAtualRef.current = onlineSession.user.id;

          // Salva sessão no localStorage
          localStorage.setItem(
            SESSION_STORAGE_KEY,
            JSON.stringify(onlineSession),
          );
          if (!cancelled) setSession(onlineSession);

          // Busca profile do Supabase (com os retiros do capataz)
          const onlineProfile = await buscarPerfil(onlineSession.user.id);

          if (onlineProfile && !cancelled) {
            setProfile(onlineProfile);
            // Cacheia profile no IndexedDB
            try {
              await cacheOfflineData(
                `profile_${onlineSession.user.id}`,
                onlineProfile,
              );
            } catch {
              /* silent */
            }
          }
        } else if (!erroSessao) {
          // O servidor diz que não há sessão (expirou ou foi revogada).
          localStorage.removeItem(SESSION_STORAGE_KEY);
          usuarioAtualRef.current = null;
          if (!cancelled) {
            setSession(null);
            setProfile(null);
          }
          if (localSession) await aoEncerrarSessao();
        }
        // Com `erroSessao` (ex.: sem rede para renovar o token) a sessão local
        // continua valendo: o app segue funcionando offline.

        // Libera loading se ainda não foi liberado do cache
        if (!resolvedFromCache && !cancelled) setLoading(false);
      } catch {
        // Offline — libera loading se ainda não resolvido
        // (só acontece se tinha sessão local mas profile não veio do cache)
        if (!resolvedFromCache && !cancelled) setLoading(false);
      }
    };

    init();

    // ── 4. onAuthStateChange — mantém sessão sincronizada ──────
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, novaSessao) => {
        if (novaSessao) {
          const novoUsuario = novaSessao.user.id;
          const anterior = usuarioAtualRef.current;
          if (anterior !== novoUsuario) {
            usuarioAtualRef.current = novoUsuario;
            // Fora do callback (o Supabase pede para não esperar dentro dele).
            setTimeout(() => {
              void isolarDadosDoUsuario(novoUsuario).then((trocou) => {
                // Outra pessoa entrou com o app aberto: recarrega sem dados da anterior.
                if (trocou && anterior) window.location.reload();
              });
            }, 0);
          }
          setSession(novaSessao);
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(novaSessao));
        } else {
          setSession(null);
          localStorage.removeItem(SESSION_STORAGE_KEY);
          setProfile(null);
          if (event === 'SIGNED_OUT' && usuarioAtualRef.current) {
            usuarioAtualRef.current = null;
            setTimeout(() => { void aoEncerrarSessao(); }, 0);
          }
        }
      },
    );

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  /**
   * Recarrega o perfil: servidor primeiro (dados atualizados depois de editar
   * o perfil), cache se estiver offline.
   */
  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const perfil = await buscarPerfil(userId);
      if (perfil) {
        setProfile(perfil);
        try {
          await cacheOfflineData(`profile_${userId}`, perfil);
        } catch {
          /* silent */
        }
        return;
      }
    } catch {
      console.warn('[useAuth] Não foi possível buscar profile (offline)');
    }

    try {
      const cached = await getCachedData<Profile>(`profile_${userId}`);
      if (cached) setProfile(cached);
    } catch {
      /* silent */
    }
  }, []);

  return { session, profile, loading, fetchProfile };
}
