/**
 * useAuth — sessão e perfil do usuário, pensado para dias sem sinal.
 *
 * Regras:
 * 1. Na abertura, lê o usuário local (`usuarioLocal.ts`, sem expiração) e
 *    libera o app na hora com ele. O online roda depois, em segundo plano.
 * 2. Só APAGA os dados do aparelho (como o botão "Sair": `encerrarSessaoLocal`) quando:
 *    - o supabase-js emite `SIGNED_OUT` (logout ou refresh token recusado); ou
 *    - `getSession()` volta erro NÃO retryable (servidor recusou a sessão).
 *    Erro retryable, exceção de rede, timeout ("lie-fi") = continua com o usuário local.
 * 3. Se o supabase-js perdeu a sessão (localStorage limpo) mas há cópia local,
 *    tenta `setSession` com ela (`recuperarSessaoDaCopia`). Só vai ao login se
 *    o servidor recusar, e mesmo assim SEM apagar fila nem dados
 *    (`suspenderSessaoLocal`): quando a mesma pessoa entra, tudo volta.
 * 4. Eventos com sessão `null` (ex.: `INITIAL_SESSION` sem rede) são ignorados
 *    quando há usuário local; só `SIGNED_OUT` desloga. Eventos COM sessão só
 *    são tratados depois de o usuário local ser lido (senão o hook regravava o
 *    usuário local sem perfil: causa do "perfil não baixado").
 * 5. Sessão válida → espelha tokens e perfil no usuário local a cada
 *    TOKEN_REFRESHED/SIGNED_IN e baixa o perfil (com os retiros do capataz).
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { getCachedData } from '@/lib/CacheEngine';
import { temInternetDeVerdade } from '@/lib/rede';
import { garantirSessaoPronta, definirRecuperadorDeSessao, EVENTO_SESSAO_PRONTA } from '@/lib/sessaoPronta';
import { pedirArmazenamentoPersistenteAposLogin } from '@/lib/instalacaoPwa';
import type { Profile } from '@/types';
import { encerrarSessaoLocal, suspenderSessaoLocal } from '../encerrarSessaoLocal';
import { recuperarSessaoDaCopia } from '../recuperarSessao';
import {
  lerUsuarioLocal,
  salvarUsuarioLocal,
  atualizarPerfilLocal,
  situacaoDoUsuarioLocal,
  situacaoPorData,
  validadoEmDe,
  DIA_MS,
  type UsuarioLocal,
} from '../usuarioLocal';
import { purgarEscopoLocal } from '../purgarEscopoLocal';
import { limparDadosLocais } from '@/lib/limparDadosLocais';

/** O perfil é revalidado com o servidor pelo menos a cada 24 h (com internet). */
const REVALIDAR_PERFIL_A_CADA_MS = DIA_MS;
/** Quanto em quanto tempo o app confere se já passou da hora de revalidar. */
const CONFERIR_A_CADA_MS = 30 * 60 * 1000;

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
  /**
   * `true` quando o usuário local passou de 7 dias sem validar com o servidor:
   * o app não libera as telas até haver internet (a tela de sessão expirada
   * permite exportar as pendências). Ver `usuarioLocal.ts`.
   */
  sessaoExpirada: boolean;
  /** Baixa o perfil do servidor e atualiza o usuário local (sem rede: mantém o atual). */
  fetchProfile: (userId: string) => Promise<void>;
  /** Renova a sessão (se houver internet) e tenta baixar o perfil de novo. */
  tentarBaixarPerfil: () => Promise<void>;
  /**
   * Vai para a tela de login SEM apagar fila nem dados do aparelho (saída da
   * tela "Perfil não baixado"). Quem entra de novo recupera tudo.
   */
  entrarDeNovo: () => Promise<void>;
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
  const [sessaoExpirada, setSessaoExpirada] = useState(false);

  // Espelhos para callbacks assíncronos (evitam closures velhas).
  const uidRef = useRef<string | null>(null);
  const profileRef = useRef<Profile | null>(null);
  /** Muda a cada logout: respostas que chegarem depois são descartadas. */
  const geracaoRef = useRef(0);
  const montadoRef = useRef(true);
  /** Usuário cujo perfil já foi baixado nesta abertura do app. */
  const perfilBaixadoDeRef = useRef<string | null>(null);
  const buscaPerfilRef = useRef<Promise<void> | null>(null);
  /** Quando o perfil foi confirmado pelo servidor pela última vez (ms). */
  const validadoEmRef = useRef<number>(Date.now());
  /** Perfil do snapshot local: referência para detectar mudança de fazenda mesmo com a sessão expirada. */
  const perfilLocalRef = useRef<Profile | null>(null);

  const definirPerfil = useCallback((perfil: Profile | null) => {
    profileRef.current = perfil;
    if (montadoRef.current) setProfile(perfil);
  }, []);

  /** `true` enquanto o próprio app encerra/recupera a sessão: o `SIGNED_OUT` que isso provoca não é recusa do servidor. */
  const ignorarSignedOutRef = useRef(false);
  const persistenciaPedidaRef = useRef(false);

  /**
   * Zera o estado e vai para o login. `apagarDados` (padrão): logout de verdade,
   * limpa o aparelho (#12). `false`: logout automático, preserva fila e dados.
   */
  const deslogar = useCallback((apagarDados: boolean = true) => {
    geracaoRef.current += 1;
    uidRef.current = null;
    perfilBaixadoDeRef.current = null;
    buscaPerfilRef.current = null;
    profileRef.current = null;
    if (montadoRef.current) {
      setSession(null);
      setProfile(null);
      setPerfilIndisponivel(false);
      setSessaoExpirada(false);
      setLoading(false);
    }
    // Recusa explícita do servidor limpa o aparelho (fila, caches, pacote de campo): #12.
    // Sessão que só sumiu não: mantém tudo para quando a pessoa entrar de novo.
    void (apagarDados ? encerrarSessaoLocal() : suspenderSessaoLocal());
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
          // Saiu da fazenda (removido) ou trocou de fazenda: o que o aparelho guardava da antiga sai (#20).
          const anterior = profileRef.current ?? perfilLocalRef.current;
          if (anterior?.farm_id && anterior.farm_id !== perfil.farm_id) {
            await purgarEscopoLocal(anterior.farm_id, perfil.id);
            if (geracao !== geracaoRef.current || uidRef.current !== userId) return;
          }
          perfilBaixadoDeRef.current = userId;
          validadoEmRef.current = Date.now();
          perfilLocalRef.current = perfil;
          definirPerfil(perfil);
          if (montadoRef.current) setSessaoExpirada(false);
          await atualizarPerfilLocal(perfil);
        } else if (!profileRef.current) {
          // Sem perfil guardado e sem rede: última chance, o cache antigo `profile_<id>`.
          let doCache: Profile | null = null;
          try {
            doCache = await getCachedData<Profile>(`profile_${userId}`);
          } catch {
            /* sem cache */
          }
          if (geracao !== geracaoRef.current || uidRef.current !== userId || profileRef.current) return;
          if (doCache?.id === userId) {
            perfilLocalRef.current = doCache;
            definirPerfil(doCache);
          } else if (montadoRef.current) {
            setPerfilIndisponivel(true);
          }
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
      // Sem perfil: o `salvarUsuarioLocal` mantém o do mesmo usuário e zera o de outro.
      // (Nunca passar `null` aqui: se o INITIAL_SESSION chegasse antes de o usuário
      // local ser lido, apagaria o perfil guardado.)
      void salvarUsuarioLocal(nova);
      if (!persistenciaPedidaRef.current) {
        persistenciaPedidaRef.current = true;
        void pedirArmazenamentoPersistenteAposLogin();
      }

      if (perfilBaixadoDeRef.current === nova.user.id) return Promise.resolve();
      return baixarPerfil(nova.user.id);
    },
    [baixarPerfil, definirPerfil],
  );

  useEffect(() => {
    montadoRef.current = true;
    let cancelado = false;
    /** Resolve quando o usuário local já foi lido e aplicado (eventos com sessão esperam por isto). */
    let liberarLocal: () => void = () => {};
    const localPronto = new Promise<void>((resolve) => {
      liberarLocal = resolve;
    });

    /**
     * Tenta restaurar a sessão do supabase-js pela cópia local. Devolve a sessão
     * restaurada, ou `null` (sem rede: segue com o local; recusada: vai ao login
     * sem apagar os dados).
     */
    const recuperarPelaCopia = async (copia?: UsuarioLocal | null): Promise<Session | null> => {
      ignorarSignedOutRef.current = true;
      let resultado: Awaited<ReturnType<typeof recuperarSessaoDaCopia>>;
      try {
        resultado = await recuperarSessaoDaCopia(copia);
      } finally {
        ignorarSignedOutRef.current = false;
      }
      if (cancelado) return null;
      if (resultado.tipo === 'recuperada') {
        await aplicarSessao(resultado.session);
        return resultado.session;
      }
      if (resultado.tipo === 'recusada' || resultado.tipo === 'sem-copia') deslogar(false);
      return null;
    };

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
      const copiaDoDisco = local;

      // Prazo da sessão local (#20): mais de 30 dias sem validar = apaga tudo;
      // de 7 a 30 = exige internet para revalidar antes de liberar as telas.
      if (local) {
        const situacao = situacaoDoUsuarioLocal(local);
        if (situacao === 'descartar') {
          await limparDadosLocais();
          local = null;
        } else {
          validadoEmRef.current = validadoEmDe(local);
          perfilLocalRef.current = local.perfil;
          if (situacao === 'expirado') {
            uidRef.current = local.session.user.id;
            setSessaoExpirada(true);
            local = null; // não libera sessão nem perfil
          }
        }
        if (cancelado) return;
      }

      if (local && uidRef.current === null) {
        uidRef.current = local.session.user.id;
        profileRef.current = local.perfil;
        setSession(local.session);
        setProfile(local.perfil);
        setLoading(false);
      }
      liberarLocal();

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

      // Sem erro e sem sessão: o supabase-js não tem sessão guardada (ex.: o
      // sistema limpou o localStorage). Dados e cópia local seguem no IndexedDB.
      if (!uidRef.current) {
        setLoading(false);
        return;
      }
      // Há usuário local: tenta restaurar a sessão pela cópia. Sem rede (ou
      // servidor travado), segue trabalhando com o usuário local.
      const recuperada = await recuperarPelaCopia(copiaDoDisco);
      if (!recuperada && !cancelado && uidRef.current) aoFicarSemSessaoOnline();
    };

    /** Sem resposta online: mantém o local e, se não houver perfil, avisa. */
    const aoFicarSemSessaoOnline = () => {
      setLoading(false);
      if (uidRef.current && !profileRef.current) setPerfilIndisponivel(true);
    };

    /**
     * Revalidação periódica (#20): com internet, o perfil é rebuscado pelo menos a
     * cada 24 h (rebaixamento de cargo, remoção da fazenda), sem precisar fechar o
     * app. Também reavalia o prazo offline (7 dias expira; 30 dias apaga).
     */
    const conferirValidade = async () => {
      const uid = uidRef.current;
      if (!uid || cancelado) return;
      const idade = Date.now() - validadoEmRef.current;
      if (idade >= REVALIDAR_PERFIL_A_CADA_MS) {
        let online = false;
        try {
          online = await temInternetDeVerdade();
        } catch {
          online = false;
        }
        if (cancelado || uidRef.current !== uid) return;
        if (online) {
          perfilBaixadoDeRef.current = null;
          await baixarPerfil(uid);
          if (cancelado || uidRef.current !== uid) return;
        }
      }
      const situacao = situacaoPorData(validadoEmRef.current);
      if (situacao === 'descartar') {
        await limparDadosLocais();
        if (!cancelado) deslogar();
      } else if (situacao === 'expirado' && montadoRef.current) {
        setSessaoExpirada(true);
      }
    };
    const aoVoltarAoApp = () => {
      if (document.visibilityState !== 'hidden') void conferirValidade();
    };
    const timerValidade = setInterval(() => void conferirValidade(), CONFERIR_A_CADA_MS);
    document.addEventListener('visibilitychange', aoVoltarAoApp);

    void iniciar();

    // ── 3. Eventos do supabase-js ──────────────────────────────────
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evento, novaSessao) => {
      if (evento === 'SIGNED_OUT') {
        // Saída iniciada pelo próprio app (sem apagar dados) ou durante a recuperação.
        if (ignorarSignedOutRef.current) return;
        deslogar();
        return;
      }
      if (!novaSessao) {
        // Ex.: INITIAL_SESSION null sem rede. Com usuário local, ignora.
        return;
      }
      // Não chamar o supabase dentro do callback (o lock do auth está preso):
      // adia para a próxima volta do event loop, e para depois de o usuário
      // local ser lido (o IndexedDB pode demorar mais que o localStorage).
      void localPronto.then(() => {
        setTimeout(() => {
          if (!cancelado) void aplicarSessao(novaSessao);
        }, 0);
      });
    });

    // ── 4. Reconexão: renova o token; com sessão pronta, atualiza o perfil ──
    const aoSessaoPronta = () => {
      const uid = uidRef.current;
      if (uid && perfilBaixadoDeRef.current !== uid) void baixarPerfil(uid);
    };
    const aoVoltarInternet = () => {
      // O evento só sai quando a sessão muda; ao reconectar, confere o perfil de qualquer forma.
      void garantirSessaoPronta().then((pronta) => {
        if (pronta && !cancelado) aoSessaoPronta();
      });
    };
    // Sessão perdida no supabase-js: quem sincroniza (outbox, pacote) pode restaurá-la pela cópia local.
    definirRecuperadorDeSessao(() => (uidRef.current ? recuperarPelaCopia() : Promise.resolve(null)));
    window.addEventListener('online', aoVoltarInternet);
    window.addEventListener(EVENTO_SESSAO_PRONTA, aoSessaoPronta);

    return () => {
      cancelado = true;
      liberarLocal();
      definirRecuperadorDeSessao(null);
      montadoRef.current = false;
      subscription.unsubscribe();
      clearInterval(timerValidade);
      document.removeEventListener('visibilitychange', aoVoltarAoApp);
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

  const entrarDeNovo = useCallback(async () => {
    // O signOut local provoca um SIGNED_OUT: não é recusa do servidor, não apaga nada.
    ignorarSignedOutRef.current = true;
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      /* segue: o objetivo é só ir para o login */
    } finally {
      ignorarSignedOutRef.current = false;
    }
    deslogar(false);
  }, [deslogar]);

  return {
    session,
    profile,
    loading,
    perfilIndisponivel,
    sessaoExpirada,
    fetchProfile,
    tentarBaixarPerfil,
    entrarDeNovo,
  };
}
