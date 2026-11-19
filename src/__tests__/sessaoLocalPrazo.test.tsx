/**
 * Issue #20: a sessão local tem prazo e o papel/fazenda são revalidados.
 *
 * - até 7 dias desde a última validação online: normal;
 * - de 7 a 30 dias: "sessão expirada" (exige internet; permite exportar pendências);
 * - além de 30 dias: apaga os dados locais;
 * - com rede, o perfil é rebaixado/atualizado em até 24 h sem recarregar o app;
 * - se a fazenda do perfil mudar (ou virar NULL), o escopo antigo é purgado.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { AuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { store, resetIdbStore, mockSupabase } from './setup';
import type { Profile } from '@/types';

vi.mock('@/lib/rede', () => ({ temInternetDeVerdade: vi.fn() }));

import { temInternetDeVerdade } from '@/lib/rede';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  CHAVE_USUARIO_LOCAL,
  DIA_MS,
  LIMITE_MAXIMO_DIAS,
  LIMITE_OFFLINE_DIAS,
  lerUsuarioLocal,
  salvarUsuarioLocal,
  situacaoDoUsuarioLocal,
  type UsuarioLocal,
} from '@/features/auth/usuarioLocal';
import { podeAcessar } from '@/features/auth/permissoes';
import { bancoLocal, escopoDe } from '@/lib/bancoLocal';
import { cacheOfflineData, getCachedData } from '@/lib/CacheEngine';

const AGORA = new Date('2026-11-17T12:00:00Z').getTime();

function sessao(uid = 'u1'): Session {
  return {
    access_token: `a-${uid}`, refresh_token: `r-${uid}`, expires_in: 3600,
    expires_at: Math.floor(AGORA / 1000) - 60, token_type: 'bearer',
    user: { id: uid, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' },
  } as Session;
}
const perfil = (extra: Partial<Profile> = {}): Profile =>
  ({ id: 'u1', farm_id: 'farm-1', role: 'admin', full_name: 'Gerente', created_at: '2026-01-01', ...extra }) as Profile;

let callbackAuth: ((e: string, s: Session | null) => void) | null = null;
let perfilNoServidor: { data: unknown; error: unknown } | Error;

function servidorResponde(p: Partial<Profile> | null) {
  perfilNoServidor = p === null ? new TypeError('Failed to fetch') : { data: { ...perfil(), ...p }, error: null };
}

const internet = temInternetDeVerdade as unknown as ReturnType<typeof vi.fn>;

async function usuarioLocalCom(diasAtras: number, p: Partial<Profile> = {}) {
  vi.setSystemTime(AGORA - diasAtras * DIA_MS);
  await salvarUsuarioLocal(sessao(), perfil(p));
  // marca a última validação online do perfil
  const atual = await lerUsuarioLocal();
  store.set(CHAVE_USUARIO_LOCAL, { ...atual!, validadoEm: AGORA - diasAtras * DIA_MS } satisfies UsuarioLocal);
  vi.setSystemTime(AGORA);
}

/** `waitFor` com relógio falso: avança 20 ms por volta até a condição valer. */
async function waitFor(condicao: () => void, voltas = 60) {
  let ultimo: unknown;
  for (let i = 0; i < voltas; i++) {
    try {
      condicao();
      return;
    } catch (e) {
      ultimo = e;
    }
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });
  }
  throw ultimo;
}

async function assentar() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(AGORA);
  resetIdbStore();
  localStorage.clear();
  callbackAuth = null;
  servidorResponde(null);
  mockSupabase.auth.onAuthStateChange = vi.fn((cb: typeof callbackAuth) => {
    callbackAuth = cb;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  mockSupabase.auth.refreshSession = vi.fn();
  mockSupabase.auth.getSession.mockResolvedValue({
    data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0),
  });
  internet.mockResolvedValue(false);
  mockSupabase.from.mockImplementation(() => ({
    select: () => ({
      eq: () => ({
        single: vi.fn(async () => {
          if (perfilNoServidor instanceof Error) throw perfilNoServidor;
          return perfilNoServidor;
        }),
      }),
    }),
  }));
});
afterEach(() => vi.useRealTimers());

describe('situacaoDoUsuarioLocal (regra de prazo)', () => {
  const local = (validadoEm?: number, salvoEm = AGORA): UsuarioLocal =>
    ({ session: sessao(), perfil: perfil(), salvoEm, ...(validadoEm !== undefined ? { validadoEm } : {}) }) as UsuarioLocal;

  it('os limites são 7 e 30 dias', () => {
    expect(LIMITE_OFFLINE_DIAS).toBe(7);
    expect(LIMITE_MAXIMO_DIAS).toBe(30);
  });

  it('até 7 dias: válido; de 7 a 30: expirado; acima de 30: descartar', () => {
    expect(situacaoDoUsuarioLocal(local(AGORA - 6.9 * DIA_MS), AGORA)).toBe('valido');
    expect(situacaoDoUsuarioLocal(local(AGORA - 7.1 * DIA_MS), AGORA)).toBe('expirado');
    expect(situacaoDoUsuarioLocal(local(AGORA - 29.9 * DIA_MS), AGORA)).toBe('expirado');
    expect(situacaoDoUsuarioLocal(local(AGORA - 30.1 * DIA_MS), AGORA)).toBe('descartar');
  });

  it('registro antigo sem validadoEm usa salvoEm', () => {
    expect(situacaoDoUsuarioLocal(local(undefined, AGORA - 10 * DIA_MS), AGORA)).toBe('expirado');
    expect(situacaoDoUsuarioLocal(local(undefined, AGORA - 1 * DIA_MS), AGORA)).toBe('valido');
  });

  it('relógio do aparelho voltado para trás não deixa a sessão "nova" para sempre', () => {
    // validado "no futuro" (relógio mexido): não é considerado válido além do normal
    expect(situacaoDoUsuarioLocal(local(AGORA + 400 * DIA_MS), AGORA)).toBe('expirado');
  });
});

describe('useAuth: prazo da sessão local', () => {
  it('6 dias sem validar, sem rede: abre normal', async () => {
    await usuarioLocalCom(6);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await assentar();
    expect(result.current.sessaoExpirada).toBe(false);
    expect(result.current.profile?.role).toBe('admin');
  });

  it('10 dias sem validar, sem rede: "sessão expirada", sem liberar o perfil, e nada é apagado ainda', async () => {
    await usuarioLocalCom(10);
    store.set('cache_lots_farm-1', { data: [1] });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await assentar();
    expect(result.current.sessaoExpirada).toBe(true);
    expect(result.current.profile).toBeNull();
    expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(true);
    expect(store.has('cache_lots_farm-1')).toBe(true); // permite exportar pendências antes
  });

  it('10 dias sem validar, mas a internet voltou e o servidor confirma: libera sozinho', async () => {
    await usuarioLocalCom(10);
    internet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao() }, error: null });
    servidorResponde({});
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.profile?.role).toBe('admin'));
    expect(result.current.sessaoExpirada).toBe(false);
    expect((await lerUsuarioLocal())?.validadoEm).toBe(AGORA);
  });

  it('40 dias sem validar: apaga os dados locais e não abre', async () => {
    await usuarioLocalCom(40);
    store.set('cache_lots_farm-1', { data: [1] });
    localStorage.setItem('convite_pendente', 'x');
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await assentar();
    expect(result.current.session).toBeNull();
    expect(result.current.profile).toBeNull();
    expect(result.current.sessaoExpirada).toBe(false);
    expect(store.has(CHAVE_USUARIO_LOCAL)).toBe(false);
    expect(store.has('cache_lots_farm-1')).toBe(false);
    expect(localStorage.getItem('convite_pendente')).toBeNull();
  });
});

describe('useAuth: revalidação do perfil em até 24 h, sem reabrir o app', () => {
  async function abrirOnline(p: Partial<Profile> = {}) {
    await usuarioLocalCom(0, p);
    internet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao() }, error: null });
    servidorResponde(p);
    const hook = renderHook(() => useAuth());
    await waitFor(() => expect(hook.result.current.profile?.id).toBe('u1'));
    await assentar();
    return hook;
  }

  it('admin rebaixado a cowboy perde /usuarios após o ciclo de 24 h (com o app aberto)', async () => {
    const { result } = await abrirOnline({ role: 'admin' });
    expect(podeAcessar('/usuarios', result.current.profile?.role)).toBe(true);

    servidorResponde({ role: 'cowboy' }); // o admin rebaixou a pessoa no servidor
    await act(async () => {
      await vi.advanceTimersByTimeAsync(25 * 60 * 60 * 1000);
    });
    await waitFor(() => expect(result.current.profile?.role).toBe('cowboy'));
    expect(podeAcessar('/usuarios', result.current.profile?.role)).toBe(false);
    expect((await lerUsuarioLocal())?.perfil?.role).toBe('cowboy');
  });

  it('antes de 24 h não rebusca o perfil', async () => {
    const { result } = await abrirOnline({ role: 'admin' });
    servidorResponde({ role: 'cowboy' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000);
    });
    expect(result.current.profile?.role).toBe('admin');
  });

  it('ao voltar ao app (visibilitychange) com mais de 24 h, revalida na hora', async () => {
    const { result } = await abrirOnline({ role: 'admin' });
    servidorResponde({ role: 'cowboy' });
    vi.setSystemTime(AGORA + 26 * 60 * 60 * 1000);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(20);
    });
    await waitFor(() => expect(result.current.profile?.role).toBe('cowboy'));
  });

  it('sem rede na hora da revalidação: mantém o perfil e tenta de novo depois', async () => {
    const { result } = await abrirOnline({ role: 'admin' });
    servidorResponde(null);
    internet.mockResolvedValue(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(25 * 60 * 60 * 1000);
    });
    expect(result.current.profile?.role).toBe('admin');
    expect(result.current.sessaoExpirada).toBe(false);
  });

  it('removido da fazenda (farm_id NULL): purga o escopo antigo do banco local e os caches da fazenda', async () => {
    const escopo = escopoDe('farm-1', 'u1');
    const db = bancoLocal();
    await db.lots.put({ escopo, id: 'l1', name: 'Lote' } as never);
    await db.pastures.put({ escopo, id: 'p1', name: 'Pasto' } as never);
    const outroEscopo = escopoDe('farm-2', 'u9');
    await db.lots.put({ escopo: outroEscopo, id: 'lx', name: 'Alheio' } as never);
    await cacheOfflineData('lots', [1, 2], { contextKey: 'farm-1' });
    await cacheOfflineData('lots', [9], { contextKey: 'farm-2' });

    await usuarioLocalCom(0, { farm_id: 'farm-1' });
    internet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao() }, error: null });
    servidorResponde({ farm_id: null as unknown as string });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.profile?.farm_id).toBeNull());
    await assentar();

    expect(await db.lots.where('escopo').equals(escopo).count()).toBe(0);
    expect(await db.pastures.where('escopo').equals(escopo).count()).toBe(0);
    expect(await db.lots.where('escopo').equals(outroEscopo).count()).toBe(1); // de outra pessoa: intocado
    expect(await getCachedData('lots', 'farm-1')).toBeNull();
    expect(await getCachedData('lots', 'farm-2')).toEqual([9]);
  });

  it('troca de fazenda também purga a fazenda antiga', async () => {
    const escopo = escopoDe('farm-1', 'u1');
    await bancoLocal().lots.put({ escopo, id: 'l1', name: 'Lote' } as never);
    await usuarioLocalCom(0, { farm_id: 'farm-1' });
    internet.mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao() }, error: null });
    servidorResponde({ farm_id: 'farm-2' });
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.profile?.farm_id).toBe('farm-2'));
    await assentar();
    expect(await bancoLocal().lots.where('escopo').equals(escopo).count()).toBe(0);
  });
});

describe('tela de sessão expirada', () => {
  it('mostra o aviso, tenta de novo e exporta as pendências', async () => {
    vi.useRealTimers();
    const { render, screen, fireEvent } = await import('@testing-library/react');
    const exportar = vi.fn().mockResolvedValue('pendencias.json');
    vi.doMock('@/features/pendencias/lib/exportar', () => ({ baixarPendencias: exportar }));
    vi.resetModules();
    const { SessaoExpirada } = await import('@/features/auth/components/SessaoExpirada');
    const tentar = vi.fn();
    render(<SessaoExpirada onTentarDeNovo={tentar} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Sessão expirada/);
    expect(screen.getByRole('alert')).toHaveTextContent(/7 dias/);
    expect(screen.getByRole('alert')).toHaveTextContent(/30 dias/);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(tentar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Exportar pendências/ }));
    await vi.waitFor(() => expect(exportar).toHaveBeenCalledTimes(1));
    vi.doUnmock('@/features/pendencias/lib/exportar');
  });
});
