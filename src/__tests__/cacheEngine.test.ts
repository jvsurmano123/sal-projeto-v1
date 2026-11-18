import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { resetIdbStore } from './setup';
import { garantirEventosReais } from './helpers/eventosReais';

// Listeners reais (independe de o setup.ts ainda stubar os eventos).
garantirEventosReais();

// =============================================================================
// CacheEngine Tests
// =============================================================================

import {
  cacheOfflineData,
  getCachedData,
  clearCache,
  cleanupExpiredEntries,
  getCacheSize,
  checkQuota,
  startQuotaMonitor,
  startAutoCleanup,
  getAllCachedMetadata,
  isDataStale,
  removeCacheEntry,
} from '@/lib/CacheEngine';

describe('CacheEngine', () => {
  beforeEach(() => {
    resetIdbStore();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-24T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Roundtrip: cache + retrieve', () => {
    it('deve armazenar e recuperar dados', async () => {
      await cacheOfflineData('farm', { name: 'Fazenda Teste', id: '1' });
      
      const data = await getCachedData<{ name: string; id: string }>('farm');
      expect(data).toEqual({ name: 'Fazenda Teste', id: '1' });
    });

    it('deve retornar null para cache inexistente', async () => {
      const data = await getCachedData('inexistente');
      expect(data).toBeNull();
    });

    it('deve suportar contextKey para isolamento', async () => {
      await cacheOfflineData('farm', { name: 'Fazenda A' }, { contextKey: 'ctx-1' });
      await cacheOfflineData('farm', { name: 'Fazenda B' }, { contextKey: 'ctx-2' });

      const a = await getCachedData<{ name: string }>('farm', 'ctx-1');
      const b = await getCachedData<{ name: string }>('farm', 'ctx-2');

      expect(a).toEqual({ name: 'Fazenda A' });
      expect(b).toEqual({ name: 'Fazenda B' });
    });

    it('deve atualizar entry com nova versão', async () => {
      await cacheOfflineData('farm', { name: 'v1' });
      await cacheOfflineData('farm', { name: 'v2' });

      const data = await getCachedData<{ name: string }>('farm');
      expect(data).toEqual({ name: 'v2' });

      const meta = await getAllCachedMetadata();
      expect(meta).toHaveLength(1);
      expect(meta[0].version).toBe(2);
    });
  });

  describe('Sem prazo de validade (ttl ignorado)', () => {
    it('continua devolvendo o dado depois do ttl passado', async () => {
      await cacheOfflineData('farm', { name: 'Test' }, { ttl: 100 });

      vi.advanceTimersByTime(200);

      const data = await getCachedData<{ name: string }>('farm');
      expect(data).toEqual({ name: 'Test' });
    });

    it('continua devolvendo o dado dias depois (ttl padrão de antes era 24h)', async () => {
      await cacheOfflineData('farm', { name: 'Test' });

      vi.advanceTimersByTime(10 * 24 * 60 * 60 * 1000); // 10 dias sem sinal

      expect(await getCachedData<{ name: string }>('farm')).toEqual({ name: 'Test' });
      const meta = await getAllCachedMetadata();
      expect(meta.map((m) => m.compoundKey)).toContain('farm');
    });

    it('isDataStale responde true quando passou da idade, mas NÃO apaga o dado', async () => {
      await cacheOfflineData('farm', { name: 'Test' }, { ttl: 100 });
      vi.advanceTimersByTime(200);

      const stale = await isDataStale('farm', 100);
      expect(stale).toBe(true);
      expect(await getCachedData<{ name: string }>('farm')).toEqual({ name: 'Test' });
    });

    it('isDataStale deve retornar false para dados frescos', async () => {
      await cacheOfflineData('farm', { name: 'Test' });

      const stale = await isDataStale('farm', 24 * 60 * 60 * 1000);
      expect(stale).toBe(false);
    });

    it('isDataStale deve retornar true para chave inexistente', async () => {
      const stale = await isDataStale('inexistente');
      expect(stale).toBe(true);
    });
  });

  describe('LRU Eviction', () => {
    it('deve remover entrada mais antiga ao exceder maxEntries', async () => {
      // Cache with maxEntries = 3
      await cacheOfflineData('key1', { data: 'value1' }, { maxEntries: 3 });
      await cacheOfflineData('key2', { data: 'value2' }, { maxEntries: 3 });
      await cacheOfflineData('key3', { data: 'value3' }, { maxEntries: 3 });

      // All 3 should exist
      expect(await getCachedData('key1')).not.toBeNull();
      expect(await getCachedData('key2')).not.toBeNull();
      expect(await getCachedData('key3')).not.toBeNull();

      // Add 4th — should evict the oldest (key1)
      await cacheOfflineData('key4', { data: 'value4' }, { maxEntries: 3 });

      expect(await getCachedData('key1')).toBeNull(); // Evicted
      expect(await getCachedData('key2')).not.toBeNull();
      expect(await getCachedData('key3')).not.toBeNull();
      expect(await getCachedData('key4')).not.toBeNull();
    });

    it('nunca remove entrada do Modo Campo (contexto campo_)', async () => {
      await cacheOfflineData('lots', [{ id: 'l1' }], { contextKey: 'campo_f1_u1', maxEntries: 2 });
      await cacheOfflineData('key1', { data: 'v1' }, { maxEntries: 2 });
      await cacheOfflineData('key2', { data: 'v2' }, { maxEntries: 2 });
      await cacheOfflineData('key3', { data: 'v3' }, { maxEntries: 2 });

      // A do campo é a mais antiga, mas fica; saem as comuns mais antigas.
      expect(await getCachedData('lots', 'campo_f1_u1')).toEqual([{ id: 'l1' }]);
      expect(await getCachedData('key1')).toBeNull();
      expect(await getCachedData('key2')).toBeNull();
      expect(await getCachedData('key3')).not.toBeNull();
    });

    it('deve atualizar LRU ao ler entrada (access order)', async () => {
      await cacheOfflineData('key1', { data: 'v1' }, { maxEntries: 2 });
      await cacheOfflineData('key2', { data: 'v2' }, { maxEntries: 2 });

      // Read key1 (updates access order)
      await getCachedData('key1');

      // Add key3 — should evict key2 (now oldest by access)
      await cacheOfflineData('key3', { data: 'v3' }, { maxEntries: 2 });

      expect(await getCachedData('key1')).not.toBeNull(); // Recently read, kept
      expect(await getCachedData('key2')).toBeNull(); // Evicted
      expect(await getCachedData('key3')).not.toBeNull(); // New entry, kept
    });
  });

  describe('Quota Monitor', () => {
    const MB = 1024 * 1024;
    function mockEstimate(usage: number, quota: number) {
      Object.defineProperty(navigator, 'storage', {
        configurable: true,
        value: { estimate: vi.fn(async () => ({ usage, quota })) },
      });
    }
    afterEach(() => {
      delete (navigator as unknown as Record<string, unknown>).storage;
    });

    it('checkQuota usa usage/quota reais do navegador (sem teto fixo)', async () => {
      mockEstimate(30 * MB, 1000 * MB);
      const quota = await checkQuota();
      expect(quota.usageBytes).toBe(30 * MB);
      expect(quota.quotaBytes).toBe(1000 * MB);
      expect(quota.usagePct).toBeCloseTo(0.03);
      expect(quota.isNearLimit).toBe(false);
    });

    it('Dexie cheio e idb-keyval vazio: isNearLimit dispara', async () => {
      expect(await getCacheSize()).toBe(0); // idb-keyval vazio
      mockEstimate(850 * MB, 1000 * MB); // o resto (Dexie) ocupa o origin
      const quota = await checkQuota();
      expect(quota.usagePct).toBeCloseTo(0.85);
      expect(quota.isNearLimit).toBe(true);
    });

    it('startQuotaMonitor emite cache:quota-warning com o percentual do estimate', async () => {
      mockEstimate(900 * MB, 1000 * MB);
      // Listener real (o setup não stuba mais os eventos da window).
      const avisos: CustomEvent[] = [];
      const ouvinte = (e: Event) => { avisos.push(e as CustomEvent); };
      window.addEventListener('cache:quota-warning', ouvinte);
      const stop = startQuotaMonitor(1000);
      try {
        await vi.advanceTimersByTimeAsync(1000);
      } finally {
        stop();
        window.removeEventListener('cache:quota-warning', ouvinte);
      }
      expect(avisos.length).toBeGreaterThan(0);
      expect(avisos[0].detail.usagePct).toBeCloseTo(0.9);
    });

    it('sem navigator.storage: não avisa', async () => {
      expect(await checkQuota()).toMatchObject({ usageBytes: 0, isNearLimit: false });
    });

    it('startQuotaMonitor deve retornar função stop()', () => {
      const stop = startQuotaMonitor(1000);
      expect(typeof stop).toBe('function');
      stop(); // Clean up the interval
    });
  });

  describe('Auto Cleanup', () => {
    it('cleanupExpiredEntries não remove nada por idade', async () => {
      await cacheOfflineData('key1', { data: 'v1' }, { ttl: 100 });
      await cacheOfflineData('key2', { data: 'v2' }, { ttl: 10_000_000 });
      await cacheOfflineData('lots', [{ id: 'l1' }], { contextKey: 'campo_f1_u1' });

      vi.advanceTimersByTime(30 * 24 * 60 * 60 * 1000); // 30 dias

      const removed = await cleanupExpiredEntries();
      expect(removed).toBe(0);

      expect(await getCachedData<{ data: string }>('key1')).toEqual({ data: 'v1' });
      expect(await getCachedData<{ data: string }>('key2')).toEqual({ data: 'v2' });
      expect(await getCachedData('lots', 'campo_f1_u1')).toEqual([{ id: 'l1' }]);
    });

    it('startAutoCleanup deve retornar função stop()', () => {
      const stop = startAutoCleanup();
      expect(typeof stop).toBe('function');
      stop(); // Clean up the interval
    });
  });

  describe('Cache Management', () => {
    it('clearCache deve remover todas as entradas', async () => {
      await cacheOfflineData('farm', { name: 'Test' });
      await cacheOfflineData('retiros', [{ id: 1 }]);
      await cacheOfflineData('lots', [{ id: 2 }]);

      expect(await getCacheSize()).toBeGreaterThan(0);

      await clearCache();

      expect(await getCacheSize()).toBe(0);
      expect(await getCachedData('farm')).toBeNull();
      expect(await getCachedData('retiros')).toBeNull();
      expect(await getCachedData('lots')).toBeNull();
    });

    it('removeCacheEntry deve remover entrada específica', async () => {
      await cacheOfflineData('farm', { name: 'A' });
      await cacheOfflineData('retiros', { name: 'B' });

      await removeCacheEntry('farm');

      expect(await getCachedData('farm')).toBeNull();
      expect(await getCachedData('retiros')).not.toBeNull();
    });

    it('getAllCachedMetadata deve retornar metadados de todas as entradas', async () => {
      await cacheOfflineData('farm', { name: 'Test' });
      await cacheOfflineData('retiros', [{ id: 1 }]);

      const meta = await getAllCachedMetadata();
      expect(meta).toHaveLength(2);
      expect(meta.map((m) => m.compoundKey)).toContain('farm');
      expect(meta.map((m) => m.compoundKey)).toContain('retiros');
      expect(meta[0].version).toBeGreaterThanOrEqual(1);
      expect(meta[0].ttl).toBeGreaterThan(0);
    });

    it('getCacheSize deve retornar 0 para cache vazio', async () => {
      expect(await getCacheSize()).toBe(0);
    });
  });
});
