/**
 * Sessão persistente: fechar e abrir o app (ou recarregar a página, com ou sem
 * internet) NÃO pode deslogar nem apagar dados.
 *
 * Causa raiz (provada em navegador): o `INITIAL_SESSION` do supabase-js chegava
 * ANTES de o IndexedDB devolver o usuário local; o hook tratava como "usuário
 * novo" e regravava o usuário local com perfil `null`. Sem internet o perfil
 * não vinha mais: "Perfil não baixado". Mais o logout automático que apagava
 * tudo quando o localStorage (sessão do supabase-js) sumia.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor, act, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthApiError, AuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { get as idbGet } from 'idb-keyval';
import { store, resetIdbStore, mockSupabase } from './setup';
import type { Profile } from '@/types';

vi.mock('@/lib/rede', () => ({ temInternetDeVerdade: vi.fn() }));
vi.mock('@/lib/instalacaoPwa', () => ({
  pedirArmazenamentoPersistente: vi.fn().mockResolvedValue(true),
  pedirArmazenamentoPersistenteAposLogin: vi.fn().mockResolvedValue(true),
}));

import { temInternetDeVerdade } from '@/lib/rede';
import { pedirArmazenamentoPersistenteAposLogin } from '@/lib/instalacaoPwa';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { RequireRole } from '@/features/auth/components/RequireRole';
import { CHAVE_USUARIO_LOCAL, lerUsuarioLocal, salvarUsuarioLocal } from '@/features/auth/usuarioLocal';
import { aguardarEncerramento } from '@/features/auth/encerrarSessaoLocal';
import { bancoLocal } from '@/lib/bancoLocal';
import { definirIdentidadeOutbox, listarPendencias } from '@/lib/outbox';

const internet = temInternetDeVerdade as unknown as ReturnType<typeof vi.fn>;

type CallbackAuth = (evento: string, sessao: Session | null) => void;
let callbackAuth: CallbackAuth | null = null;

function sessao(uid = 'u1', refresh = `refresh-${uid}`, expiraEm = 3600): Session {
  return {
    access_token: `access-${uid}`, refresh_token: refresh, expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + expiraEm, token_type: 'bearer',
    user: { id: uid, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' },
  } as Session;
}
const perfil = (uid = 'u1'): Profile =>
  ({ id: uid, farm_id: 'farm-1', role: 'cowboy', full_name: 'Peão Teste', created_at: '2026-01-01' }) as Profile;

const erroRetryable = () => new AuthRetryableFetchError('Failed to fetch', 0);
const erroRecusado = () => new AuthApiError('Invalid Refresh Token: Already Used', 400, 'refresh_token_already_used');

async function assentar(ms = 30) {
  await act(async () => { await new Promise((r) => setTimeout(r, ms)); });
}

/** Perfil no servidor: por padrão sem rede. */
function servidorDoPerfil(resultado: { data: unknown; error: unknown } | Error) {
  const single = resultado instanceof Error ? vi.fn().mockRejectedValue(resultado) : vi.fn().mockResolvedValue(resultado);
  mockSupabase.from.mockReturnValue({ select: () => ({ eq: () => ({ single }) }) });
  return single;
}

async function semearAparelho(uid = 'u1') {
  await salvarUsuarioLocal(sessao(uid), perfil(uid));
  store.set('cache_lots_farm-1', { data: [1, 2, 3] });
  await bancoLocal().outbox.put({
    id: 'item-1', seq: 1, tipo: 'abastecimento', payload: { n: 1 },
    estado: 'pendente', tentativas: 0, proximaTentativa: 0, criadoEm: Date.now(),
    usuarioId: uid, farmId: 'farm-1',
  } as never);
}

/** Espera o app desistir da sessão (servidor recusou) e ir para o login. */
async function esperarIrParaOLogin() {
  await waitFor(() => expect(mockSupabase.auth.setSession).toHaveBeenCalled());
  await waitFor(() => expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(false));
  await aguardarEncerramento();
}

async function dadosPreservados() {
  expect(await bancoLocal().outbox.count()).toBe(1);
  expect(store.has('cache_lots_farm-1')).toBe(true);
}

beforeEach(async () => {
  resetIdbStore();
  localStorage.clear();
  callbackAuth = null;
  await bancoLocal().outbox.clear();
  definirIdentidadeOutbox(null);
  mockSupabase.auth.onAuthStateChange = vi.fn((cb: CallbackAuth) => {
    callbackAuth = cb;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  mockSupabase.auth.refreshSession = vi.fn();
  mockSupabase.auth.setSession = vi.fn();
  mockSupabase.auth.signOut = vi.fn().mockResolvedValue({ error: null });
  internet.mockResolvedValue(true);
  servidorDoPerfil(new TypeError('Failed to fetch'));
  vi.mocked(pedirArmazenamentoPersistenteAposLogin).mockClear();
});
afterEach(() => vi.restoreAllMocks());

describe('corrida: INITIAL_SESSION antes do usuário local (causa raiz)', () => {
  it('não apaga o perfil guardado e, sem internet, o app abre com o perfil local', async () => {
    await semearAparelho();
    internet.mockResolvedValue(false);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1') }, error: null });

    // a leitura do usuário local demora (como o IndexedDB real do celular)
    const lerNormal = vi.mocked(idbGet).getMockImplementation()!;
    vi.mocked(idbGet).mockImplementation((chave: IDBValidKey) =>
      new Promise((resolve) => setTimeout(() => resolve(lerNormal(chave)), 40)) as never);

    const { result } = renderHook(() => useAuth());
    // o supabase-js já entrega a sessão do localStorage ao se inscrever
    act(() => callbackAuth!('INITIAL_SESSION', sessao('u1')));
    await assentar(250);

    expect(result.current.profile?.full_name).toBe('Peão Teste');
    expect(result.current.perfilIndisponivel).toBe(false);
    const local = await lerUsuarioLocal();
    expect(local?.perfil?.full_name).toBe('Peão Teste');
  });

  it('abrir offline várias vezes seguidas mantém o perfil (fechar e abrir sempre funciona)', async () => {
    await semearAparelho();
    internet.mockResolvedValue(false);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1') }, error: null });
    for (let i = 0; i < 3; i++) {
      const { result, unmount } = renderHook(() => useAuth());
      act(() => callbackAuth!('INITIAL_SESSION', sessao('u1')));
      await assentar(60);
      expect(result.current.profile?.full_name).toBe('Peão Teste');
      expect((await lerUsuarioLocal())?.perfil).not.toBeNull();
      unmount();
    }
    await dadosPreservados();
  });
});

describe('espelho da sessão renovada na cópia local', () => {
  it.each(['TOKEN_REFRESHED', 'SIGNED_IN'])('%s grava os tokens novos na cópia local e mantém o perfil', async (evento) => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1') }, error: null });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.profile?.id).toBe('u1'));

    act(() => callbackAuth!(evento, sessao('u1', 'refresh-NOVO')));
    await assentar();

    const local = await lerUsuarioLocal();
    expect(local?.session.refresh_token).toBe('refresh-NOVO');
    expect(local?.perfil?.full_name).toBe('Peão Teste');
  });
});

describe('recuperar a sessão a partir da cópia local', () => {
  it('supabase-js sem sessão + cópia local: setSession com os tokens da cópia, sem deslogar nem apagar', async () => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    const renovada = sessao('u1', 'refresh-RENOVADO');
    mockSupabase.auth.setSession.mockResolvedValue({ data: { session: renovada, user: renovada.user }, error: null });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(mockSupabase.auth.setSession).toHaveBeenCalled());
    await assentar();

    expect(mockSupabase.auth.setSession).toHaveBeenCalledWith({
      access_token: 'access-u1', refresh_token: 'refresh-u1',
    });
    expect(result.current.session?.user.id).toBe('u1');
    expect(result.current.profile?.full_name).toBe('Peão Teste');
    await dadosPreservados();
    expect((await lerUsuarioLocal())?.session.refresh_token).toBe('refresh-RENOVADO');
  });

  it('sem internet na recuperação (erro de rede): continua com o usuário local, sem apagar nada', async () => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSupabase.auth.setSession.mockResolvedValue({ data: { session: null, user: null }, error: erroRetryable() });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(mockSupabase.auth.setSession).toHaveBeenCalled());
    await assentar();

    expect(result.current.session?.user.id).toBe('u1');
    expect(result.current.profile?.full_name).toBe('Peão Teste');
    expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(true);
    await dadosPreservados();
  });

  it('setSession que lança exceção de rede também mantém tudo', async () => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSupabase.auth.setSession.mockRejectedValue(new TypeError('Failed to fetch'));

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(mockSupabase.auth.setSession).toHaveBeenCalled());
    await assentar();

    expect(result.current.session?.user.id).toBe('u1');
    await dadosPreservados();
  });

  it('servidor RECUSA a cópia: vai para o login e PRESERVA a fila e os dados (logout automático não apaga)', async () => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSupabase.auth.setSession.mockResolvedValue({ data: { session: null, user: null }, error: erroRecusado() });

    const { result } = renderHook(() => useAuth());
    await esperarIrParaOLogin();
    await assentar();

    expect(result.current.session).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toBeNull();
    await dadosPreservados();
  });

  it('sem sessão e sem cópia local: vai para o login sem apagar o banco local', async () => {
    store.set('cache_lots_farm-1', { data: [1] });
    await bancoLocal().outbox.put({
      id: 'item-1', seq: 1, tipo: 'abastecimento', payload: {}, estado: 'pendente', tentativas: 0,
      proximaTentativa: 0, criadoEm: Date.now(), usuarioId: 'u1', farmId: 'farm-1',
    } as never);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await assentar();

    expect(result.current.session).toBeNull();
    await dadosPreservados();
  });
});

describe('a mesma pessoa volta e tudo volta; outra pessoa fica isolada (#15)', () => {
  it('depois de a sessão ser recusada, a fila continua do u1 e não aparece para o u2', async () => {
    await semearAparelho('u1');
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSupabase.auth.setSession.mockResolvedValue({ data: { session: null, user: null }, error: erroRecusado() });
    const { unmount } = renderHook(() => useAuth());
    await esperarIrParaOLogin();
    unmount();

    definirIdentidadeOutbox({ usuarioId: 'u2', farmId: 'farm-1' });
    expect(await listarPendencias()).toHaveLength(0);

    definirIdentidadeOutbox({ usuarioId: 'u1', farmId: 'farm-1' });
    expect(await listarPendencias()).toHaveLength(1);
  });

  it('o mesmo usuário entra de novo (SIGNED_IN): a cópia local volta com os dados', async () => {
    await semearAparelho('u1');
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSupabase.auth.setSession.mockResolvedValue({ data: { session: null, user: null }, error: erroRecusado() });
    const { result } = renderHook(() => useAuth());
    await esperarIrParaOLogin();
    expect(result.current.session).toBeNull();

    servidorDoPerfil({ data: perfil('u1'), error: null });
    act(() => callbackAuth!('SIGNED_IN', sessao('u1', 'refresh-login-novo')));
    await waitFor(() => expect(result.current.profile?.id).toBe('u1'));
    await dadosPreservados();
    expect((await lerUsuarioLocal())?.session.refresh_token).toBe('refresh-login-novo');
  });
});

describe('nenhum caminho sem resposta do servidor desloga ou apaga dados', () => {
  const cenarios: Array<[string, () => void]> = [
    ['getSession rejeita por falta de rede', () => mockSupabase.auth.getSession.mockRejectedValue(new TypeError('Failed to fetch'))],
    ['getSession devolve erro retryable', () => mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() })],
    ['getSession trava (lie-fi: internet falsa)', () => mockSupabase.auth.getSession.mockReturnValue(new Promise(() => {}))],
    ['sem sessão no supabase-js e sem internet', () => {
      internet.mockResolvedValue(false);
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
      mockSupabase.auth.setSession.mockReturnValue(new Promise(() => {}));
    }],
    ['ping de internet rejeita', () => {
      internet.mockRejectedValue(new Error('timeout'));
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });
    }],
  ];

  it.each(cenarios)('%s: continua logado, com perfil e dados', async (_nome, preparar) => {
    await semearAparelho();
    preparar();
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await assentar(80);

    expect(result.current.session?.user.id).toBe('u1');
    expect(result.current.profile?.full_name).toBe('Peão Teste');
    expect(result.current.perfilIndisponivel).toBe(false);
    expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(true);
    await dadosPreservados();
  });

  it('só a recusa explícita (SIGNED_OUT / refresh recusado em getSession) apaga o aparelho', async () => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1') }, error: null });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.profile?.id).toBe('u1'));
    await act(async () => callbackAuth!('SIGNED_OUT', null));
    await waitFor(() => expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(false));
    await aguardarEncerramento();
    expect(await bancoLocal().outbox.count()).toBe(0);
  });
});

describe('armazenamento persistente depois do login', () => {
  it('pede uma vez ao ter sessão, mesmo com vários eventos de sessão', async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1') }, error: null });
    servidorDoPerfil({ data: perfil('u1'), error: null });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.profile?.id).toBe('u1'));
    act(() => callbackAuth!('TOKEN_REFRESHED', sessao('u1', 'r2')));
    await assentar();
    expect(pedirArmazenamentoPersistenteAposLogin).toHaveBeenCalled();
  });
});

describe('"Entrar de novo" (sem beco sem saída)', () => {
  it('useAuth.entrarDeNovo vai ao login preservando fila e dados', async () => {
    await semearAparelho();
    internet.mockResolvedValue(false);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: erroRetryable() });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => { await result.current.entrarDeNovo(); });
    await aguardarEncerramento();

    expect(result.current.session).toBeNull();
    expect(mockSupabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    await dadosPreservados();
  });

  it('perfil sem baixar: a tela oferece "Tentar de novo" e "Entrar de novo"', async () => {
    const tentar = vi.fn().mockResolvedValue(undefined);
    const entrar = vi.fn().mockResolvedValue(undefined);
    render(
      <MemoryRouter initialEntries={['/campo']}>
        <Routes>
          <Route element={<RequireRole profile={null} perfilIndisponivel onTentarDeNovo={tentar} onEntrarDeNovo={entrar} />}>
            <Route path="/campo" element={<p>Modo Campo</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Tentar de novo/ }));
    await waitFor(() => expect(tentar).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: /Entrar de novo/ }));
    await waitFor(() => expect(entrar).toHaveBeenCalledTimes(1));
  });
});
