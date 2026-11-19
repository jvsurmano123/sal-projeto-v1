/**
 * limparDadosLocais (logout) e contagem de registros não enviados.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { clear } from 'idb-keyval';
import { store, resetIdbStore } from './setup';
import { limparDadosLocais, contarPendentesDeSync } from '@/lib/limparDadosLocais';
import { bancoLocal, NOME_BANCO_LOCAL } from '@/lib/bancoLocal';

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
    await expect(limparDadosLocais()).resolves.toMatchObject({ ok: true });
    expect(localStorage.getItem('sb-teste-auth-token')).toBeNull();
    expect(store.size).toBe(0);
  });
});

// ─── Issue #17: o banco `sal-campo` (Dexie) tem que ser apagado de verdade ────

async function nomesDeBancos(): Promise<string[]> {
  return (await indexedDB.databases()).map((b) => b.name ?? '');
}

async function semear() {
  const db = bancoLocal();
  await db.outbox.put({
    id: 'i1', seq: 1, tipo: 'abastecimento', payload: { n: 1 }, estado: 'pendente',
    tentativas: 0, proximaTentativa: 0, criadoEm: 1, usuarioId: 'u1', farmId: 'f1',
  } as never);
  await db.lots.put({ escopo: 'f1:u1', id: 'l1', name: 'Lote 1' } as never);
  await db.pastures.put({ escopo: 'f1:u1', id: 'p1', name: 'Pasto 1' } as never);
  expect(await db.outbox.count()).toBe(1);
}

describe('limparDadosLocais: banco sal-campo (#17)', () => {
  beforeEach(async () => {
    resetIdbStore();
    localStorage.clear();
    vi.stubGlobal('caches', { keys: vi.fn().mockResolvedValue([]), delete: vi.fn() });
    await bancoLocal().open();
    await bancoLocal().outbox.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('com o Dexie ABERTO: a outbox e as tabelas de campo ficam vazias e o banco some', async () => {
    await semear();
    const r = await limparDadosLocais();
    expect(r.ok).toBe(true);
    expect(await nomesDeBancos()).not.toContain(NOME_BANCO_LOCAL);
    // o app continua utilizável depois (reabre sozinho, vazio)
    expect(await bancoLocal().outbox.count()).toBe(0);
    expect(await bancoLocal().lots.count()).toBe(0);
    expect(await bancoLocal().pastures.count()).toBe(0);
  });

  it('sem indexedDB.databases() (Safari/Firefox antigos): apaga sal-campo pela lista de nomes conhecidos', async () => {
    await semear();
    const real = indexedDB;
    const semDatabases = new Proxy(real, {
      get(alvo, prop) {
        if (prop === 'databases') return undefined;
        const v = Reflect.get(alvo, prop, alvo);
        return typeof v === 'function' ? v.bind(alvo) : v;
      },
    });
    vi.stubGlobal('indexedDB', semDatabases);
    const r = await limparDadosLocais();
    vi.unstubAllGlobals();
    vi.stubGlobal('caches', { keys: vi.fn().mockResolvedValue([]), delete: vi.fn() });
    expect(r.ok).toBe(true);
    expect(await nomesDeBancos()).not.toContain(NOME_BANCO_LOCAL);
    expect(await bancoLocal().outbox.count()).toBe(0);
  });

  it('apaga também o banco legado maxima_outbox', async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('maxima_outbox', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('outbox');
      req.onsuccess = () => { req.result.close(); resolve(); };
      req.onerror = () => reject(req.error);
    });
    expect(await nomesDeBancos()).toContain('maxima_outbox');
    await limparDadosLocais();
    expect(await nomesDeBancos()).not.toContain('maxima_outbox');
  });

  it('deleteDatabase BLOQUEADO por outra conexão: não finge sucesso do banco, mas as tabelas ficam vazias e avisa', async () => {
    await semear();
    // outra aba/janela segurando o banco aberto e ignorando o pedido para fechar
    const outraAba = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(NOME_BANCO_LOCAL);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      const r = await limparDadosLocais({ esperaMaximaMs: 150 });
      expect(r.bloqueados).toContain(NOME_BANCO_LOCAL);
      expect(r.ok).toBe(true); // dados apagados por tabela, mesmo com o banco preso
    } finally {
      // a outra aba solta o banco: o delete pendente termina e o app reabre vazio
      outraAba.close();
    }
    expect(await bancoLocal().outbox.count()).toBe(0);
    expect(await bancoLocal().lots.count()).toBe(0);
  });

  it('bloqueado E sem conseguir limpar as tabelas: devolve falha (quem chama não pode dizer "dados apagados")', async () => {
    await semear();
    const outraAba = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(NOME_BANCO_LOCAL);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(bancoLocal(), 'transaction').mockRejectedValue(new Error('quota'));
    try {
      const r = await limparDadosLocais({ esperaMaximaMs: 100 });
      expect(r.ok).toBe(false);
      expect(r.falhas).toContain(NOME_BANCO_LOCAL);
    } finally {
      outraAba.close();
    }
  });

  it('a limpeza das outras partes continua mesmo se o banco falhar', async () => {
    store.set('cache_x', 1);
    localStorage.setItem('sb-token', 'x');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(bancoLocal(), 'transaction').mockRejectedValue(new Error('boom'));
    await limparDadosLocais({ esperaMaximaMs: 100 });
    expect(store.size).toBe(0);
    expect(localStorage.getItem('sb-token')).toBeNull();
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
