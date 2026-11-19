/**
 * Sessão offline: o app não pode deslogar sozinho por falta de rede.
 *
 * Cobre useAuth (usuário local sem expiração), RequireRole sem perfil e
 * garantirSessaoPronta (token válido antes de sincronizar).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor, act, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthApiError, AuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { store, resetIdbStore, mockSupabase } from './setup';
import { espiarListeners } from './helpers/listeners';
import type { Profile } from '@/types';

vi.mock('@/lib/rede', () => ({
  temInternetDeVerdade: vi.fn(),
}));

import { temInternetDeVerdade } from '@/lib/rede';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { RequireRole } from '@/features/auth/components/RequireRole';
import {
  CHAVE_USUARIO_LOCAL,
  salvarUsuarioLocal,
  lerUsuarioLocal,
  atualizarPerfilLocal,
} from '@/features/auth/usuarioLocal';
import { garantirSessaoPronta, EVENTO_SESSAO_PRONTA, reiniciarEstadoDaSessaoPronta } from '@/lib/sessaoPronta';
import { cacheOfflineData } from '@/lib/CacheEngine';

const mockInternet = temInternetDeVerdade as unknown as ReturnType<typeof vi.fn>;

type CallbackAuth = (evento: string, sessao: Session | null) => void;
let callbackAuth: CallbackAuth | null = null;

function sessao(uid = 'u1', expiraEmSegundos = -60): Session {
  return {
    access_token: `access-${uid}`,
    refresh_token: `refresh-${uid}`,
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + expiraEmSegundos,
    token_type: 'bearer',
    user: {
      id: uid,
      aud: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: '2026-01-01',
    },
  } as Session;
}

function perfil(uid = 'u1', extra: Partial<Profile> = {}): Profile {
  return {
    id: uid,
    farm_id: 'farm-1',
    role: 'supplementer',
    full_name: 'Peão Teste',
    created_at: '2026-01-01',
    ...extra,
  };
}

/** Resposta de `from('profiles').select().eq().single()`. */
function mockPerfilNoServidor(resultado: { data: unknown; error: unknown } | Error) {
  const single =
    resultado instanceof Error
      ? vi.fn().mockRejectedValue(resultado)
      : vi.fn().mockResolvedValue(resultado);
  const eq = vi.fn(() => ({ single }));
  const select = vi.fn(() => ({ eq }));
  mockSupabase.from.mockReturnValue({ select });
  return { select, single };
}

const erroRetryable = () => new AuthRetryableFetchError('Failed to fetch', 0);
const erroRecusado = () =>
  new AuthApiError('Invalid Refresh Token: Refresh Token Not Found', 400, 'refresh_token_not_found');

/** Deixa as promessas e os setTimeout(0) do hook rodarem. */
async function esperarAssentar() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 10));
  });
}

beforeEach(() => {
  resetIdbStore();
  localStorage.clear();
  callbackAuth = null;
  mockSupabase.auth.onAuthStateChange = vi.fn((cb: CallbackAuth) => {
    callbackAuth = cb;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  mockSupabase.auth.refreshSession = vi.fn();
  mockInternet.mockResolvedValue(false);
  // Por padrão: sem rede para o perfil.
  mockPerfilNoServidor(new TypeError('Failed to fetch'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useAuth offline', () => {
  it('erro retryable no getSession NÃO desloga: sessão e perfil vêm do usuário local', async () => {
    await salvarUsuarioLocal(sessao('u1'), perfil('u1'));
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });

    const { result } = renderHook(() => useAuth());

    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(mockSupabase.auth.getSession).toHaveBeenCalled());
    await esperarAssentar();

    expect(result.current.session?.user.id).toBe('u1');
    expect(result.current.profile?.full_name).toBe('Peão Teste');
    expect(result.current.perfilIndisponivel).toBe(false);
    expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(true);
  });

  it('exceção de rede no getSession também mantém o usuário local', async () => {
    await salvarUsuarioLocal(sessao('u1'), perfil('u1'));
    mockSupabase.auth.getSession.mockRejectedValue(new TypeError('Failed to fetch'));

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(mockSupabase.auth.getSession).toHaveBeenCalled());
    await esperarAssentar();

    expect(result.current.session?.user.id).toBe('u1');
    expect(result.current.profile?.id).toBe('u1');
  });

  it('erro NÃO retryable (refresh_token_not_found) desloga e apaga o usuário local', async () => {
    await salvarUsuarioLocal(sessao('u1'), perfil('u1'));
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRecusado() });

    const { result } = renderHook(() => useAuth());

    await waitFor(() => expect(result.current.session).toBeNull());
    await esperarAssentar();
    expect(result.current.profile).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(await lerUsuarioLocal()).toBeNull();
  });

  it('INITIAL_SESSION com null não desloga quando há usuário local; SIGNED_OUT desloga', async () => {
    await salvarUsuarioLocal(sessao('u1'), perfil('u1'));
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await esperarAssentar();

    act(() => callbackAuth!('INITIAL_SESSION', null));
    act(() => callbackAuth!('TOKEN_REFRESHED', null));
    await esperarAssentar();
    expect(result.current.session?.user.id).toBe('u1');
    expect(result.current.profile?.id).toBe('u1');
    expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(true);

    act(() => callbackAuth!('SIGNED_OUT', null));
    await esperarAssentar();
    expect(result.current.session).toBeNull();
    expect(result.current.profile).toBeNull();
    expect(await lerUsuarioLocal()).toBeNull();
  });

  it('perfil local continua disponível 3 dias depois, sem rede', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const agora = new Date('2026-11-17T06:00:00Z');
    vi.setSystemTime(agora);
    await salvarUsuarioLocal(sessao('u1', 3600), perfil('u1', { role: 'cowboy' }));

    vi.setSystemTime(new Date(agora.getTime() + 3 * 24 * 60 * 60 * 1000));
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await esperarAssentar();

    expect(result.current.session?.user.id).toBe('u1');
    expect(result.current.profile?.role).toBe('cowboy');
    expect(result.current.perfilIndisponivel).toBe(false);
  });

  it('sessão válida online atualiza o snapshot e grava o perfil (com retiros) no usuário local', async () => {
    const online = sessao('u1', 3600);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: online }, error: null });
    mockPerfilNoServidor({
      data: { ...perfil('u1', { role: 'foreman' }), retiro_capatazes: [{ retiro_id: 'r1' }, { retiro_id: 'r2' }] },
      error: null,
    });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.profile?.role).toBe('foreman'));

    expect(result.current.profile?.retiro_ids).toEqual(['r1', 'r2']);
    expect(result.current.profile).not.toHaveProperty('retiro_capatazes');
    const local = await lerUsuarioLocal();
    expect(local?.session.access_token).toBe('access-u1');
    expect(local?.perfil?.retiro_ids).toEqual(['r1', 'r2']);
  });

  it('sem perfil no aparelho e sem rede: marca perfilIndisponivel (sem girar para sempre)', async () => {
    await salvarUsuarioLocal(sessao('u1'), null);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.perfilIndisponivel).toBe(true));
    expect(result.current.session?.user.id).toBe('u1');
    expect(result.current.profile).toBeNull();
  });

  it('supabase-js sem sessão guardada: sem internet mantém o local; com internet e cópia recusada vai ao login', async () => {
    await salvarUsuarioLocal(sessao('u1'), perfil('u1'));
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

    mockSupabase.auth.setSession = vi.fn().mockResolvedValue({ data: { session: null, user: null }, error: erroRetryable() });
    const primeiro = renderHook(() => useAuth());
    await waitFor(() => expect(mockSupabase.auth.setSession).toHaveBeenCalled());
    await esperarAssentar();
    expect(primeiro.result.current.session?.user.id).toBe('u1');
    primeiro.unmount();

    mockSupabase.auth.setSession = vi.fn().mockResolvedValue({ data: { session: null, user: null }, error: erroRecusado() });
    const segundo = renderHook(() => useAuth());
    await waitFor(() => expect(mockSupabase.auth.setSession).toHaveBeenCalled());
    await waitFor(async () => expect(await lerUsuarioLocal()).toBeNull());
    expect(segundo.result.current.session).toBeNull();
  });

  it('migra a chave antiga sb-session para o usuário local e apaga a chave', async () => {
    localStorage.setItem('sb-session', JSON.stringify(sessao('u9')));
    await cacheOfflineData('profile_u9', perfil('u9'));
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.session?.user.id).toBe('u9'));
    await esperarAssentar();

    expect(localStorage.getItem('sb-session')).toBeNull();
    expect(result.current.profile?.id).toBe('u9');
    expect((await lerUsuarioLocal())?.session.user.id).toBe('u9');
  });
});

describe('usuarioLocal', () => {
  it('atualizarPerfilLocal ignora perfil de outro usuário e sem usuário local', async () => {
    await atualizarPerfilLocal(perfil('u1'));
    expect(await lerUsuarioLocal()).toBeNull();

    await salvarUsuarioLocal(sessao('u1'), perfil('u1', { full_name: 'Original' }));
    await atualizarPerfilLocal(perfil('u2', { full_name: 'Intruso' }));
    expect((await lerUsuarioLocal())?.perfil?.full_name).toBe('Original');
  });

  it('salvarUsuarioLocal sem perfil mantém o perfil do mesmo usuário', async () => {
    await salvarUsuarioLocal(sessao('u1'), perfil('u1'));
    await salvarUsuarioLocal(sessao('u1', 3600));
    expect((await lerUsuarioLocal())?.perfil?.id).toBe('u1');

    await salvarUsuarioLocal(sessao('u2', 3600));
    expect((await lerUsuarioLocal())?.perfil).toBeNull();
  });
});

describe('RequireRole sem perfil', () => {
  it('perfilIndisponivel mostra aviso e "Tentar de novo" chama a ação', async () => {
    const tentar = vi.fn().mockResolvedValue(undefined);
    render(
      <MemoryRouter initialEntries={['/campo']}>
        <Routes>
          <Route element={<RequireRole profile={null} perfilIndisponivel onTentarDeNovo={tentar} />}>
            <Route path="/campo" element={<p>Modo Campo</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.queryByText('Carregando perfil...')).toBeNull();
    expect(screen.getByText(/Seu perfil ainda não foi baixado neste aparelho/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tentar de novo/ }));
    await waitFor(() => expect(tentar).toHaveBeenCalledTimes(1));
  });
});

describe('useAuth reage aos eventos reais da window', () => {
  /** Monta o hook offline com usuário local e perfil antigo (nada baixado do servidor). */
  async function montarOffline() {
    await salvarUsuarioLocal(sessao('u1'), perfil('u1'));
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });
    const hook = renderHook(() => useAuth());
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    await esperarAssentar();
    expect(hook.result.current.profile?.full_name).toBe('Peão Teste');
    return hook;
  }

  it('app:sessao-pronta baixa o perfil do servidor e re-renderiza com o dado novo', async () => {
    const { result } = await montarOffline();
    mockPerfilNoServidor({ data: { ...perfil('u1'), full_name: 'Nome Novo' }, error: null });

    await act(async () => {
      window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_PRONTA));
    });

    await waitFor(() => expect(result.current.profile?.full_name).toBe('Nome Novo'));
  });

  it('online chama garantirSessaoPronta (renova o token ao reconectar)', async () => {
    await montarOffline();
    mockInternet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockClear();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1', 3600) }, error: null });

    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => expect(mockSupabase.auth.getSession).toHaveBeenCalled());
  });

  it('unmount remove os listeners: depois dele, app:sessao-pronta não baixa perfil', async () => {
    const espia = espiarListeners();
    try {
      const { unmount } = await montarOffline();
      // visibilitychange: revalidação do perfil em até 24 h (#20)
      expect(espia.pendentes().sort()).toEqual(['document:visibilitychange', 'window:app:sessao-pronta', 'window:online']);
      const perfilServidor = mockPerfilNoServidor({ data: { ...perfil('u1'), full_name: 'Nome Novo' }, error: null });

      unmount();
      expect(espia.pendentes()).toEqual([]);

      window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_PRONTA));
      await new Promise((r) => setTimeout(r, 30));
      expect(perfilServidor.single).not.toHaveBeenCalled();
    } finally {
      espia.limpar();
    }
  });
});

describe('garantirSessaoPronta', () => {
  // Listener REAL na window (o jsdom entrega o evento de verdade): o teste
  // verifica que alguém que escuta `app:sessao-pronta` recebe o evento.
  let recebidos: Event[] = [];
  const ouvinte = (e: Event) => { recebidos.push(e); };
  beforeEach(() => {
    reiniciarEstadoDaSessaoPronta();
    recebidos = [];
    window.addEventListener(EVENTO_SESSAO_PRONTA, ouvinte);
  });
  afterEach(() => {
    window.removeEventListener(EVENTO_SESSAO_PRONTA, ouvinte);
  });

  it('sem internet → false, sem chamar refresh nem getSession', async () => {
    mockInternet.mockResolvedValue(false);
    expect(await garantirSessaoPronta()).toBe(false);
    expect(mockSupabase.auth.refreshSession).not.toHaveBeenCalled();
    expect(mockSupabase.auth.getSession).not.toHaveBeenCalled();
    expect(recebidos).toHaveLength(0);
  });

  it('com internet e token perto de vencer → chama refreshSession e dispara o evento', async () => {
    mockInternet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1', 30) }, error: null });
    mockSupabase.auth.refreshSession.mockResolvedValue({
      data: { session: sessao('u1', 3600), user: sessao('u1').user },
      error: null,
    });

    expect(await garantirSessaoPronta()).toBe(true);
    expect(mockSupabase.auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(recebidos).toHaveLength(1);
    expect(recebidos[0].type).toBe(EVENTO_SESSAO_PRONTA);
  });

  it('token ainda válido → não renova, mas dispara o evento', async () => {
    mockInternet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1', 3600) }, error: null });

    expect(await garantirSessaoPronta()).toBe(true);
    expect(mockSupabase.auth.refreshSession).not.toHaveBeenCalled();
    expect(recebidos).toHaveLength(1);
  });

  it('erro retryable ou recusado → false, sem evento', async () => {
    mockInternet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });
    expect(await garantirSessaoPronta()).toBe(false);

    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1', 10) }, error: null });
    mockSupabase.auth.refreshSession.mockResolvedValue({
      data: { session: null, user: null },
      error: erroRecusado(),
    });
    expect(await garantirSessaoPronta()).toBe(false);
    expect(recebidos).toHaveLength(0);
  });

  it('sem sessão guardada → false', async () => {
    mockInternet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await garantirSessaoPronta()).toBe(false);
  });

  it('chamadas simultâneas compartilham a mesma promessa', async () => {
    mockInternet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1', 3600) }, error: null });

    const [a, b] = await Promise.all([garantirSessaoPronta(), garantirSessaoPronta()]);
    expect(a).toBe(true);
    expect(b).toBe(true);
    expect(mockSupabase.auth.getSession).toHaveBeenCalledTimes(1);
    expect(mockInternet).toHaveBeenCalledTimes(1);
  });
});
