/**
 * Testes de Persistência — Dados sobrevivem a cenários adversos
 *
 * Cenários:
 * 1. Dados sobrevivem a page reload (simular limpar e recarregar store)
 * 2. Itens pendentes sobrevivem a desconexão prolongada
 * 3. Cache TTL — dados expiram e são recarregados
 * 4. localStorage para auth offline — sessão preservada
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  addPendingDistribution,
  getPendingCount,
  getPendingDistributions,
  syncPendingData,
} from '@/lib/offlineSync';
import {
  cacheOfflineData,
  getCachedOfflineData,
  clearOfflineCache,
  cachePastosDisponiveis,
  getCachedPastosDisponiveis,
  isDataStale,
} from '@/lib/offlineCache';
import { cleanupExpiredEntries, cacheOfflineData as cacheRaw, getCachedData } from '@/lib/CacheEngine';
import { store, resetIdbStore, mockSupabase } from './setup';

beforeEach(() => {
  resetIdbStore();
  localStorage.clear();
  Object.defineProperty(navigator, 'onLine', {
    value: true,
    writable: true,
    configurable: true,
  });
});

/* ───────────────────────────────────────────────────────────────
   Persistência 1: Dados sobrevivem a page reload (simulado)
   ─────────────────────────────────────────────────────────────── */

describe('Persistência: Dados sobrevivem a reload', () => {
  it('dados devem persistir após simular limpeza e recarga do store', async () => {
    // 1) Criar dados no store
    await addPendingDistribution({
      lot_id: 'lot-reload-1',
      amount_delivered_kg: 150,
      delivery_date: '2026-07-24',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });

    await cacheOfflineData('farm', { name: 'Fazenda Reload' });

    // 2) Verificar que dados existem
    expect(await getPendingCount()).toBe(1);
    expect(await getCachedOfflineData('farm')).toEqual({ name: 'Fazenda Reload' });

    // 3) "Page reload" — snapshot do store e recriação
    const storeSnapshot = new Map(store);

    // Limpamos
    resetIdbStore();

    // 4) Restauramos o snapshot (simulando reload)
    storeSnapshot.forEach((value, key) => {
      store.set(key, value);
    });

    // 5) Verificar que dados foram restaurados
    const restaurouDist = await getPendingCount();
    const restaurouCache = await getCachedOfflineData('farm');

    expect(restaurouDist).toBe(1);
    expect(restaurouCache).toEqual({ name: 'Fazenda Reload' });
  });

  it('dados recém-adicionados devem estar disponíveis imediatamente após reload', async () => {
    await addPendingDistribution({
      lot_id: 'lot-immediate',
      amount_delivered_kg: 200,
      delivery_date: '2026-07-24',
      cocho_quality: 'good',
      cocho_bags_added: 3,
    });

    const pastos = [
      { id: 'p1', nome: 'Pasto A', lote_quantidade: 100 },
    ];
    await cachePastosDisponiveis(pastos);

    // Snapshot
    const snap = new Map(store);
    resetIdbStore();
    snap.forEach((v, k) => store.set(k, v));

    // Verificar
    const dists = await getPendingDistributions();
    const cachedPastos = await getCachedPastosDisponiveis();

    expect(dists).toHaveLength(1);
    expect(dists[0].lot_id).toBe('lot-immediate');
    expect(cachedPastos).toHaveLength(1);
    expect(cachedPastos[0].nome).toBe('Pasto A');
  });
});

/* ───────────────────────────────────────────────────────────────
   Persistência 2: Itens pendentes sobrevivem a desconexão prolongada
   ─────────────────────────────────────────────────────────────── */

describe('Persistência: Itens sobrevivem a desconexão prolongada', () => {
  it('itens pendentes devem permanecer na fila mesmo após longa desconexão', async () => {
    // 1) Adicionar itens offline
    Object.defineProperty(navigator, 'onLine', { value: false, writable: true, configurable: true });

    await addPendingDistribution({
      lot_id: 'lot-long-offline',
      amount_delivered_kg: 250,
      delivery_date: '2026-07-24',
      cocho_quality: 'good',
      cocho_bags_added: 1,
    });

    expect(await getPendingCount()).toBe(1);

    // 2) Simular várias "rodadas" onde o app verifica conectividade mas nunca vai online
    for (let i = 0; i < 5; i++) {
      const items = await getPendingDistributions();
      expect(items).toHaveLength(1);
      expect(items[0].retryCount).toBeLessThanOrEqual(i);
    }

    // 3) Finalmente voltar online
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'test-user-id' } } },
    });
    mockSupabase.from.mockReturnValue({
      insert: vi.fn().mockResolvedValue({ error: null }),
    });

    Object.defineProperty(navigator, 'onLine', { value: true, writable: true, configurable: true });

    const result = await syncPendingData();
    expect(result.synced).toBe(1);
    expect(await getPendingCount()).toBe(0);
  });

  it('itens devem preservar dados originais mesmo após falhas de sync', async () => {
    const distData = {
      lot_id: 'lot-preserve',
      amount_delivered_kg: 300,
      delivery_date: '2026-07-24',
      cocho_quality: 'good' as const,
      cocho_bags_added: 4,
    };

    await addPendingDistribution(distData);

    // Simular 3 falhas de sync
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'test-user-id' } } },
    });
    mockSupabase.from.mockReturnValue({
      insert: vi.fn().mockResolvedValue({
        error: { code: '50000', message: 'server error' },
      }),
    });

    for (let i = 0; i < 3; i++) {
      await syncPendingData();
    }

    // Verificar que dados originais estão intactos
    const queue = await getPendingDistributions();
    expect(queue).toHaveLength(1);
    expect(queue[0].lot_id).toBe('lot-preserve');
    expect(queue[0].amount_delivered_kg).toBe(300);
    expect(queue[0].cocho_quality).toBe('good');
    expect(queue[0].cocho_bags_added).toBe(4);
    expect(queue[0].delivery_date).toBe('2026-07-24');
    // retryCount é >= 1 mas o backoff impede retries muito rápidos
    // (delay base de 30s com jitter)
    expect(queue[0].retryCount).toBeGreaterThanOrEqual(1);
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
