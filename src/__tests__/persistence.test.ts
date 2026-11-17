/**
 * Testes de persistência — dados sobrevivem a cenários adversos
 *
 * Cenários:
 * 1. Lançamentos da outbox sobrevivem a fechar e abrir o app (IndexedDB real)
 * 2. Itens pendentes sobrevivem a desconexão prolongada e a falhas de envio
 * 3. Cache TTL — dados expiram e são recarregados
 * 4. localStorage para auth offline — sessão preservada
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  cacheOfflineData,
  getCachedOfflineData,
  clearOfflineCache,
  cachePastosDisponiveis,
  getCachedPastosDisponiveis,
  isDataStale,
} from '@/lib/offlineCache';
import { cleanupExpiredEntries, cacheOfflineData as cacheRaw, getCachedData } from '@/lib/CacheEngine';
import { ArmazemDexie, criarBancoOutbox, type BancoOutbox } from '@/lib/outbox/armazemDexie';
import { store, resetIdbStore } from './setup';
import { abastecimento, montarOutboxDeTeste, simularSupabase } from './outbox/outboxDeTeste';

const bancos: BancoOutbox[] = [];
let nomeBanco = '';

/** Abre (ou reabre, como num novo carregamento do app) a outbox gravada no IndexedDB. */
function abrirOutbox() {
  const db = criarBancoOutbox(nomeBanco);
  bancos.push(db);
  return { db, ...montarOutboxDeTeste({ armazem: ArmazemDexie.deBanco(db) }) };
}

beforeEach(() => {
  resetIdbStore();
  localStorage.clear();
  nomeBanco = `outbox-persistencia-${Math.random().toString(36).slice(2)}`;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  Object.defineProperty(navigator, 'onLine', {
    value: true,
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  for (const db of bancos.splice(0)) db.close();
  vi.restoreAllMocks();
});

/* ───────────────────────────────────────────────────────────────
   Persistência 1: Dados sobrevivem a reload
   ─────────────────────────────────────────────────────────────── */

describe('Persistência: dados sobrevivem a reload', () => {
  it('lançamento da outbox continua lá depois de fechar e abrir o app, com o mesmo id e payload', async () => {
    const antes = abrirOutbox();
    antes.ambiente.internet = false;
    const item = await antes.outbox.enfileirar('abastecimento', abastecimento('lot-reload-1', 150));
    antes.db.close();

    const depois = abrirOutbox();
    const itens = await depois.outbox.listarPendencias();

    expect(itens).toHaveLength(1);
    expect(itens[0].id).toBe(item.id);
    expect(itens[0].payload).toEqual(abastecimento('lot-reload-1', 150));
  });

  it('caches de leitura sobrevivem a reload (snapshot do store)', async () => {
    await cacheOfflineData('farm', { name: 'Fazenda Reload' });
    await cachePastosDisponiveis([{ id: 'p1', nome: 'Pasto A', lote_quantidade: 100 }]);

    const snap = new Map(store);
    resetIdbStore();
    snap.forEach((v, k) => store.set(k, v));

    expect(await getCachedOfflineData('farm')).toEqual({ name: 'Fazenda Reload' });
    const cachedPastos = await getCachedPastosDisponiveis();
    expect(cachedPastos).toHaveLength(1);
    expect(cachedPastos[0].nome).toBe('Pasto A');
  });
});

/* ───────────────────────────────────────────────────────────────
   Persistência 2: Itens pendentes sobrevivem a desconexão prolongada
   ─────────────────────────────────────────────────────────────── */

describe('Persistência: itens sobrevivem a desconexão prolongada', () => {
  it('sem sinal por várias aberturas do app, o item fica guardado sem gastar tentativas e sobe quando a rede volta', async () => {
    const escritas = simularSupabase();
    let item = { id: '' };
    for (let abertura = 0; abertura < 5; abertura++) {
      const { outbox, ambiente, db } = abrirOutbox();
      ambiente.internet = false;
      if (abertura === 0) item = await outbox.enfileirar('abastecimento', abastecimento('lot-long-offline', 250));
      await outbox.processarAgora();
      const [guardado] = await outbox.listarPendencias();
      expect(guardado.id).toBe(item.id);
      expect(guardado.tentativas).toBe(0);
      db.close();
    }

    const { outbox } = abrirOutbox();
    await outbox.processarAgora();
    expect(escritas.map((e) => e.chave)).toEqual([item.id]);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });

  it('falhas de envio não alteram os dados do lançamento', async () => {
    simularSupabase((alvo) => (alvo === 'distributions' ? { message: 'server error', code: '50000' } : null));
    const { outbox } = abrirOutbox();
    const dados = abastecimento('lot-preserve', 300);
    await outbox.enfileirar('abastecimento', dados);

    await outbox.processarAgora();

    const [guardado] = await outbox.listarPendencias();
    expect(guardado.payload).toEqual(dados);
    expect(guardado.estado).toBe('pendente');
    expect(guardado.tentativas).toBe(1);
  });
});

/* ───────────────────────────────────────────────────────────────
   Persistência 3: Cache TTL — dados expiram e são recarregados
   ─────────────────────────────────────────────────────────────── */

describe('Persistência: Cache TTL', () => {
  it('dados devem expirar após TTL e retornar null (via CacheEngine)', async () => {
    // Cachear com TTL de 1ms usando CacheEngine diretamente (aceita strings)
    await cacheRaw('ttl-test', { value: 42 }, { ttl: 1 });

    // Aguardar expiração
    await new Promise((r) => setTimeout(r, 10));

    const data = await getCachedData<{ value: number }>('ttl-test');
    expect(data).toBeNull();
  });

  it('dados frescos devem ser retornados normalmente (via offlineCache)', async () => {
    // Cachear com TTL de 24h usando offlineCache (OfflineCacheKey)
    await cacheOfflineData('farm', { name: 'Fazenda Fresca' });

    const data = await getCachedOfflineData<{ name: string }>('farm');
    expect(data).toEqual({ name: 'Fazenda Fresca' });
  });

  it('cleanupExpiredEntries deve remover dados expirados', async () => {
    // Criar entradas com TTL curto via CacheEngine
    await cacheRaw('expire-1', { v: 1 }, { ttl: 1 });
    await cacheRaw('expire-2', { v: 2 }, { ttl: 1 });
    // Criar entrada com TTL longo
    await cacheRaw('keep-1', { v: 3 }, { ttl: 24 * 60 * 60 * 1000 });

    // Aguardar expiração das primeiras
    await new Promise((r) => setTimeout(r, 10));

    const removed = await cleanupExpiredEntries();
    expect(removed).toBeGreaterThanOrEqual(2);

    // Entradas expiradas devem ter sido removidas
    const expired1 = await getCachedData('expire-1');
    const expired2 = await getCachedData('expire-2');
    expect(expired1).toBeNull();
    expect(expired2).toBeNull();

    // Entrada fresca deve permanecer
    const keep = await getCachedData<{ v: number }>('keep-1');
    expect(keep).toEqual({ v: 3 });

    await clearOfflineCache();
  });

  it('isDataStale deve retornar true para dados expirados após TTL personalizado', async () => {
    await cacheOfflineData('farm', { data: 'test' });

    // Aguardar um pouco
    await new Promise((r) => setTimeout(r, 10));

    // Com maxAgeMs=1 (1ms), deve ser stale
    const stale = await isDataStale('farm', 1);
    expect(stale).toBe(true);
  });
});

/* ───────────────────────────────────────────────────────────────
   Persistência 4: localStorage para auth offline
   ─────────────────────────────────────────────────────────────── */

describe('Persistência: localStorage — auth offline', () => {
  it('sessão auth deve ser preservada no localStorage durante offline', () => {
    const sessionData = {
      access_token: 'mock-token-xyz',
      refresh_token: 'mock-refresh-xyz',
      user: { id: 'user-1', email: 'test@farm.com' },
      expires_at: Date.now() + 3600000,
    };

    localStorage.setItem('supabase.auth.token', JSON.stringify(sessionData));

    const stored = localStorage.getItem('supabase.auth.token');
    expect(stored).toBeTruthy();

    const parsed = JSON.parse(stored!);
    expect(parsed.access_token).toBe('mock-token-xyz');
    expect(parsed.user.id).toBe('user-1');
  });

  it('dados de sessão devem sobreviver a toggle offline/online', () => {
    localStorage.setItem('sb-teste-auth-token', JSON.stringify({
      user: { id: 'user-1' },
      token: 'abc123',
    }));

    for (let i = 0; i < 10; i++) {
      const isOnline = i % 2 === 0;
      Object.defineProperty(navigator, 'onLine', {
        value: isOnline,
        writable: true,
        configurable: true,
      });

      const session = localStorage.getItem('sb-teste-auth-token');
      expect(session).toBeTruthy();
      const parsed = JSON.parse(session!);
      expect(parsed.user.id).toBe('user-1');
    }
  });

  it('configurações de usuário devem persistir via localStorage', () => {
    const settings = {
      theme: 'dark',
      fontSize: 'large',
      notifications: false,
    };

    localStorage.setItem('app-settings', JSON.stringify(settings));

    const stored = localStorage.getItem('app-settings');
    expect(stored).toBeTruthy();

    const restored = JSON.parse(stored!);
    expect(restored.theme).toBe('dark');
    expect(restored.fontSize).toBe('large');
    expect(restored.notifications).toBe(false);
  });

  it('localStorage deve preservar estado após operações intensas', () => {
    for (let i = 0; i < 50; i++) {
      localStorage.setItem(`offline-key-${i}`, JSON.stringify({ index: i, data: `value-${i}` }));
    }

    for (let i = 0; i < 50; i++) {
      const val = localStorage.getItem(`offline-key-${i}`);
      expect(val).toBeTruthy();
      const parsed = JSON.parse(val!);
      expect(parsed.index).toBe(i);
    }

    localStorage.clear();
  });
});
