import { describe, it, expect, beforeEach } from 'vitest';
import {
  cacheOfflineData,
  getCachedOfflineData,
  getAllCachedMetadata,
  clearOfflineCache,
  isDataStale,
  getCacheAge,
  getCacheSize,
  cachePastosDisponiveis,
  getCachedPastosDisponiveis,
} from '@/lib/offlineCache';
import { resetIdbStore } from './setup';

beforeEach(() => {
  resetIdbStore();
});

/* ────────────── Cache CRUD ────────────── */

describe('offlineCache — CRUD', () => {
  it('deve retornar null para cache inexistente', async () => {
    const data = await getCachedOfflineData('farm');
    expect(data).toBeNull();
  });

  it('deve armazenar e recuperar dados', async () => {
    await cacheOfflineData('farm', { name: 'Fazenda Teste' });
    const data = await getCachedOfflineData<{ name: string }>('farm');
    expect(data).toEqual({ name: 'Fazenda Teste' });
  });

  it('deve suportar contextKey para isolamento de contexto', async () => {
    await cacheOfflineData('farm', { name: 'Fazenda A' }, 'ctx-1');
    await cacheOfflineData('farm', { name: 'Fazenda B' }, 'ctx-2');

    const a = await getCachedOfflineData<{ name: string }>('farm', 'ctx-1');
    const b = await getCachedOfflineData<{ name: string }>('farm', 'ctx-2');

    expect(a).toEqual({ name: 'Fazenda A' });
    expect(b).toEqual({ name: 'Fazenda B' });
  });

  it('deve limpar todo o cache', async () => {
    await cacheOfflineData('farm', { name: 'Test' });
    await cacheOfflineData('retiros', [{ id: 1 }]);
    await clearOfflineCache();

    expect(await getCachedOfflineData('farm')).toBeNull();
    expect(await getCachedOfflineData('retiros')).toBeNull();
  });

  it('deve retornar metadata do cache', async () => {
    await cacheOfflineData('farm', { name: 'Fazenda' });
    const meta = await getAllCachedMetadata();
    expect(meta).toHaveProperty('farm');
    expect(meta.farm!.version).toBe(1);
    expect(meta.farm!.updatedAt).toBeTruthy();
  });
});

/* ────────────── Cache Age & Staleness ────────────── */

describe('offlineCache — Age & Staleness', () => {
  it('deve retornar null para idade de cache inexistente', async () => {
    expect(await getCacheAge('farm')).toBeNull();
  });

  it('deve retornar idade em ms para cache existente', async () => {
    await cacheOfflineData('farm', { name: 'Test' });
    const age = await getCacheAge('farm');
    expect(age).toBeLessThan(5000); // deve ser recente (< 5s)
  });

  it('deve retornar true para dados stale com maxAge baixo', async () => {
    await cacheOfflineData('farm', { name: 'Test' });
    // Dados são considerados stale se maxAge <= 0
    // Como age é >= 0 e maxAge=0, verifica se age >= maxAge
    const stale = await isDataStale('farm', -1);
    expect(stale).toBe(true);
  });

  it('deve retornar false para dados frescos', async () => {
    await cacheOfflineData('farm', { name: 'Test' });
    // maxAge de 24h — dados acabaram de ser criados, não estão stale
    const stale = await isDataStale('farm', 24 * 60 * 60 * 1000);
    expect(stale).toBe(false);
  });
});

/* ────────────── Cache Size ────────────── */

describe('offlineCache — Size', () => {
  it('deve retornar 0 para cache vazio', async () => {
    const size = await getCacheSize();
    expect(size).toBe(0);
  });

  it('deve retornar tamanho > 0 para cache com dados', async () => {
    await cacheOfflineData('farm', { name: 'Fazenda Teste', largeArray: new Array(100).fill('data') });
    const size = await getCacheSize();
    expect(size).toBeGreaterThan(0);
  });
});

/* ────────────── Pastos Transfer Cache ────────────── */

describe('offlineCache — Pastos Transfer Cache', () => {
  it('deve retornar array vazio quando não há cache', async () => {
    const pastos = await getCachedPastosDisponiveis();
    expect(pastos).toEqual([]);
  });

  it('deve armazenar e recuperar pastos com TTL', async () => {
    const entrada = [
      { id: 'p1', nome: 'Pasto 1', lote_quantidade: 100 },
      { id: 'p2', nome: 'Pasto 2', lote_quantidade: 50 },
    ];
    await cachePastosDisponiveis(entrada);
    const pastos = await getCachedPastosDisponiveis();
    expect(pastos).toHaveLength(2);
    expect(pastos[0].nome).toBe('Pasto 1');
  });
});
