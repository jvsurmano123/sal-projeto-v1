/**
 * limparDadosLocais (logout) e contagem de registros não enviados.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { clear } from 'idb-keyval';
import { store, resetIdbStore } from './setup';
import { limparDadosLocais, contarPendentesDeSync } from '@/lib/limparDadosLocais';

const { mockContarPendencias } = vi.hoisted(() => ({ mockContarPendencias: vi.fn() }));
vi.mock('@/lib/outbox', () => ({ contarPendencias: mockContarPendencias }));

describe('limparDadosLocais', () => {
  let cachesApagados: string[];

  beforeEach(() => {
    resetIdbStore();
    localStorage.clear();
    sessionStorage.clear();
    cachesApagados = [];
    vi.stubGlobal('caches', {
      keys: vi.fn().mockResolvedValue([
        'supabase-api-cache',
        'pages-cache',
        'image-cache',
        'workbox-precache-v2-https://app/',
      ]),
      delete: vi.fn((nome: string) => {
        cachesApagados.push(nome);
        return Promise.resolve(true);
      }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('apaga IndexedDB, filas, localStorage e caches de dados', async () => {
    store.set('cache_lots_farm-1', { data: [1, 2, 3] });
    store.set('pending_distributions_queue', [{ id: 'd1' }]);
    store.set('profile_u1', { id: 'u1' });
    store.set('usuario_local', { session: { user: { id: 'u1' } }, perfil: null, salvoEm: 1 });
    localStorage.setItem('sb-teste-auth-token', '{"user":{"id":"u1"}}');
    localStorage.setItem('hermes_offline_queue', '[{"id":"x","entity":"lot"}]');
    localStorage.setItem('convite_pendente', 'abc');
    localStorage.setItem('theme-preference', '{"theme":"dark"}');
    sessionStorage.setItem('qualquer', '1');

    await limparDadosLocais();

    expect(clear).toHaveBeenCalled();
    expect(store.size).toBe(0);
    expect(store.has('usuario_local')).toBe(false);
    expect(localStorage.getItem('sb-teste-auth-token')).toBeNull();
    expect(localStorage.getItem('hermes_offline_queue')).toBeNull();
    expect(localStorage.getItem('convite_pendente')).toBeNull();
    expect(sessionStorage.getItem('qualquer')).toBeNull();
    expect(cachesApagados.sort()).toEqual(['image-cache', 'pages-cache', 'supabase-api-cache']);
  });

  it('preserva a preferência de tema e o pré-cache do app', async () => {
    localStorage.setItem('theme-preference', '{"theme":"dark"}');
    await limparDadosLocais();
    expect(localStorage.getItem('theme-preference')).toBe('{"theme":"dark"}');
    expect(cachesApagados.some((n) => n.startsWith('workbox-precache'))).toBe(false);
  });

  it('continua limpando mesmo se o Cache Storage falhar', async () => {
    vi.stubGlobal('caches', { keys: vi.fn().mockRejectedValue(new Error('indisponível')), delete: vi.fn() });
    localStorage.setItem('sb-teste-auth-token', 'x');
    store.set('cache_x', 1);
    await expect(limparDadosLocais()).resolves.toBeUndefined();
    expect(localStorage.getItem('sb-teste-auth-token')).toBeNull();
    expect(store.size).toBe(0);
  });
});

describe('contarPendentesDeSync', () => {
  beforeEach(() => {
    resetIdbStore();
    localStorage.clear();
    mockContarPendencias.mockReset();
  });

  it('vem da outbox: aguardando + com problema', async () => {
    mockContarPendencias.mockResolvedValue({ aguardando: 4, comProblema: 1, total: 5, bloqueados: 1 });
    expect(await contarPendentesDeSync()).toBe(5);
  });

  it('não conta mais as filas antigas (*_queue / *_falhas): só a outbox', async () => {
    store.set('pending_distributions_queue', [{ id: 1 }, { id: 2 }]);
    store.set('mortality_falhas', [{ id: 3 }]);
    mockContarPendencias.mockResolvedValue({ aguardando: 0, comProblema: 0, total: 0, bloqueados: 0 });
    expect(await contarPendentesDeSync()).toBe(0);
  });

  it('devolve null quando não dá para conferir a outbox (quem chama trata como "pode haver")', async () => {
    mockContarPendencias.mockRejectedValue(new Error('IndexedDB indisponível'));
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await contarPendentesDeSync()).toBeNull();
    aviso.mockRestore();
  });
});
