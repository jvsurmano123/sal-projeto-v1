import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { cacheOfflineData, getCachedData } from '@/lib/CacheEngine';
import type { Profile } from '@/types';

const SESSION_STORAGE_KEY = 'sb-session';

export function useAuth() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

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
        // Tem sessão local → atualiza estado
        if (!cancelled) setSession(localSession);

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
        const { data: { session: onlineSession } } =
          await supabase.auth.getSession();
        if (cancelled) return;

        if (onlineSession) {
          // Salva sessão no localStorage
          localStorage.setItem(
            SESSION_STORAGE_KEY,
            JSON.stringify(onlineSession),
          );
          if (!cancelled) setSession(onlineSession);

          // Busca profile do Supabase
          const { data: onlineProfile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', onlineSession.user.id)
            .single();

          if (onlineProfile && !cancelled) {
            const profileData = onlineProfile as Profile;
            setProfile(profileData);
            // Cacheia profile no IndexedDB
            try {
              await cacheOfflineData(
                `profile_${onlineSession.user.id}`,
                profileData,
              );
            } catch {
              /* silent */
            }
          }
        } else {
          // Online diz que não há sessão → limpa cache local
          localStorage.removeItem(SESSION_STORAGE_KEY);
          if (!cancelled) {
            setSession(null);
            setProfile(null);
          }
        }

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
      (_event, session) => {
        setSession(session);
        if (session) {
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        } else {
          localStorage.removeItem(SESSION_STORAGE_KEY);
          setProfile(null);
        }
      },
    );

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const fetchProfile = useCallback(async (userId: string) => {
    // ── 1. Tenta cache primeiro ────────────────────────────────
    try {
      const cached = await getCachedData<Profile>(`profile_${userId}`);
      if (cached) {
        setProfile(cached);
        return;
      }
    } catch {
      /* silent */
    }

    // ── 2. Depois tenta Supabase ───────────────────────────────
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (data) {
        const profileData = data as Profile;
        setProfile(profileData);
        // Salva no cache
        try {
          await cacheOfflineData(`profile_${userId}`, profileData);
        } catch {
          /* silent */
        }
      }
    } catch {
      console.warn('[useAuth] Não foi possível buscar profile (offline)');
    }
  }, []);

  return { session, profile, loading, fetchProfile };
}
