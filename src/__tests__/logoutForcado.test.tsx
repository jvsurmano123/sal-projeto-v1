/**
 * Issue #12: logout forçado (SIGNED_OUT, refresh token recusado) limpa o aparelho inteiro, como o botão "Sair": usuário local,
 * caches, convite pendente, pacote de campo e a OUTBOX.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { AuthApiError, AuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { store, resetIdbStore, mockSupabase } from './setup';
import type { Profile } from '@/types';

vi.mock('@/lib/rede', () => ({ temInternetDeVerdade: vi.fn() }));

import { temInternetDeVerdade } from '@/lib/rede';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { authService } from '@/features/auth/services/authService';
import { aguardarEncerramento, encerrarSessaoLocal } from '@/features/auth/encerrarSessaoLocal';
import { salvarUsuarioLocal, CHAVE_USUARIO_LOCAL } from '@/features/auth/usuarioLocal';
import { bancoLocal } from '@/lib/bancoLocal';
import * as limpeza from '@/lib/limparDadosLocais';

type CallbackAuth = (evento: string, sessao: Session | null) => void;
let callbackAuth: CallbackAuth | null = null;

function sessao(uid = 'u1'): Session {
  return {
    access_token: `a-${uid}`, refresh_token: `r-${uid}`, expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) - 60, token_type: 'bearer',
    user: { id: uid, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' },
  } as Session;
}
const perfil = (uid = 'u1'): Profile =>
  ({ id: uid, farm_id: 'farm-1', role: 'cowboy', full_name: 'Peão', created_at: '2026-01-01' }) as Profile;

async function semearAparelho() {
  await salvarUsuarioLocal(sessao('u1'), perfil('u1'));
  store.set('cache_lots_farm-1', { data: [1, 2, 3] });
  store.set('cache_pastures_farm-1', { data: [4] });
  localStorage.setItem('convite_pendente', 'token-de-admin');
  localStorage.setItem('theme-preference', '{"theme":"dark"}');
  localStorage.setItem('sb-x-auth-token', '{"user":{"id":"u1"}}');
  await bancoLocal().outbox.put({
    id: 'item-1', seq: 1, tipo: 'abastecimento', payload: { n: 1 },
    estado: 'pendente', tentativas: 0, proximaTentativa: 0, criadoEm: Date.now(),
    usuarioId: 'u1', farmId: 'farm-1',
  } as never);
  expect(await bancoLocal().outbox.count()).toBe(1);
}

async function esperarLimpar() {
  await waitFor(() => expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(false));
  await aguardarEncerramento();
}

async function conferirAparelhoLimpo() {
  expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(false);
  expect(store.has('cache_lots_farm-1')).toBe(false);
  expect(store.has('cache_pastures_farm-1')).toBe(false);
  expect(await bancoLocal().outbox.count()).toBe(0);
  expect(localStorage.getItem('convite_pendente')).toBeNull();
  expect(localStorage.getItem('sb-x-auth-token')).toBeNull();
  // só a preferência de tema sobrevive
  expect(localStorage.length).toBe(1);
  expect(localStorage.getItem('theme-preference')).not.toBeNull();
}

beforeEach(async () => {
  resetIdbStore();
  localStorage.clear();
  callbackAuth = null;
  await bancoLocal().outbox.clear();
  mockSupabase.auth.onAuthStateChange = vi.fn((cb: CallbackAuth) => {
    callbackAuth = cb;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  mockSupabase.auth.refreshSession = vi.fn();
  (temInternetDeVerdade as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(true);
  mockSupabase.from.mockReturnValue({
    select: () => ({ eq: () => ({ single: vi.fn().mockResolvedValue({ data: perfil('u1'), error: null }) }) }),
  });
});
afterEach(() => vi.restoreAllMocks());

describe('logout forçado limpa o aparelho (#12)', () => {
  it('SIGNED_OUT: apaga usuário local, caches, convite pendente e a outbox', async () => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao('u1') }, error: null });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.session?.user.id).toBe('u1'));
    await waitFor(() => expect(callbackAuth).not.toBeNull());
    // o aplicarSessao regrava o usuário local: reponha o estado "sujo" antes do evento
    await semearAparelho().catch(() => undefined);

    await act(async () => callbackAuth!('SIGNED_OUT', null));
    await esperarLimpar();

    expect(result.current.session).toBeNull();
    await conferirAparelhoLimpo();
  });

  it('getSession com refresh_token_not_found (erro não retryable): limpa tudo', async () => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: null },
      error: new AuthApiError('Invalid Refresh Token: Refresh Token Not Found', 400, 'refresh_token_not_found'),
    });
    renderHook(() => useAuth());
    await esperarLimpar();
    await conferirAparelhoLimpo();
  });

  it('sem sessão guardada, COM internet e a cópia recusada: vai ao login SEM limpar (só "Sair" e a recusa da sessão do supabase-js limpam)', async () => {
    await semearAparelho();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSupabase.auth.setSession = vi.fn().mockResolvedValue({
      data: { session: null, user: null },
      error: new AuthApiError('Invalid Refresh Token: Already Used', 400, 'refresh_token_already_used'),
    });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(false));
    await aguardarEncerramento();
    expect(result.current.session).toBeNull();
    expect(await bancoLocal().outbox.count()).toBe(1);
    expect(store.has('cache_lots_farm-1')).toBe(true);
  });

  it('sem sessão guardada e SEM internet: NÃO limpa (segue offline com o usuário local)', async () => {
    await semearAparelho();
    (temInternetDeVerdade as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(false);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSupabase.auth.setSession = vi.fn().mockResolvedValue({
      data: { session: null, user: null },
      error: new AuthRetryableFetchError('Failed to fetch', 0),
    });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => new Promise((r) => setTimeout(r, 30)));
    expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(true);
    expect(await bancoLocal().outbox.count()).toBe(1);
  });
});

describe('um único caminho de encerramento', () => {
  it('chamadas simultâneas compartilham a mesma limpeza (o signOut do botão também emite SIGNED_OUT)', async () => {
    const espiao = vi.spyOn(limpeza, 'limparDadosLocais');
    await semearAparelho();
    const a = encerrarSessaoLocal();
    const b = encerrarSessaoLocal();
    expect(b).toBe(a);
    await a;
    expect(espiao).toHaveBeenCalledTimes(1);
  });

  it('authService.sair() limpa tudo, inclusive a outbox', async () => {
    await semearAparelho();
    mockSupabase.auth.signOut = vi.fn().mockResolvedValue({ error: null });
    await authService.sair({ redirecionar: false });
    await conferirAparelhoLimpo();
  });

  it('um login novo espera a limpeza em andamento terminar', async () => {
    await semearAparelho();
    let liberar!: () => void;
    const ok = { ok: true, falhas: [], bloqueados: [] };
    vi.spyOn(limpeza, 'limparDadosLocais').mockImplementation(() => new Promise<typeof ok>((r) => { liberar = () => r(ok); }));
    mockSupabase.auth.signInWithPassword = vi.fn().mockResolvedValue({ data: { user: {} }, error: null });

    void encerrarSessaoLocal();
    let entrou = false;
    const login = authService.signIn('b@x.com', 'senha').then(() => { entrou = true; });
    await act(async () => new Promise((r) => setTimeout(r, 20)));
    expect(entrou).toBe(false);
    expect(mockSupabase.auth.signInWithPassword).not.toHaveBeenCalled();

    liberar();
    await login;
    expect(entrou).toBe(true);
    expect(mockSupabase.auth.signInWithPassword).toHaveBeenCalledTimes(1);
  });
});
