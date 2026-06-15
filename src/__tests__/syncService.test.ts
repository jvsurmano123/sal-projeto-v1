import { describe, it, expect, beforeEach } from 'vitest';
import { SyncService } from '@/services/syncService';
import { resetIdbStore, mockSupabase } from './setup';
import type { SyncQueueItem } from '@/types';

beforeEach(() => {
  resetIdbStore();
});

function createSyncItem(overrides: Partial<SyncQueueItem> = {}): SyncQueueItem {
  return {
    id: 'test-transfer-1',
    tipo: 'transferencia',
    payload: {
      id: 'transfer-1',
      pasture_origem_id: 'pasture-1',
      tipo: 'total',
      quantidade_total: 50,
      destinos: [{ pasture_destino_id: 'pasture-2', quantidade: 50, pasture_destino_nome: 'Pasto B' }],
      usuario_id: 'user-1',
      status: 'pending' as any,
      created_at: new Date().toISOString(),
      usuario_nome: 'Test User',
      farm_id: 'farm-1',
      retiro_origem_nome: 'Retiro A',
      pasture_origem_nome: 'Pasto A',
      retiro_destino_id: 'retiro-b',
      retiro_destino_nome: 'Retiro B',
    },
    tentativas: 0,
    max_tentativas: 5,
    proximo_retry_em: undefined as any,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/* ────────────── Queue Basics ────────────── */

describe('SyncService — Fila de Transferências', () => {
  it('deve iniciar com fila vazia', async () => {
    const fila = await SyncService.listarPendentes();
    expect(fila).toEqual([]);
    expect(await SyncService.getPendingCount()).toBe(0);
  });

  it('deve adicionar item na fila', async () => {
    const item = createSyncItem();
    await SyncService.adicionarFila(item);
    const fila = await SyncService.listarPendentes();
    expect(fila).toHaveLength(1);
    expect(fila[0].id).toBe('test-transfer-1');
  });

  it('deve remover item da fila', async () => {
    const item = createSyncItem();
    await SyncService.adicionarFila(item);
    await SyncService.removerDaFila(item.id);
    expect(await SyncService.getPendingCount()).toBe(0);
  });

  it('deve listar múltiplos itens', async () => {
    await SyncService.adicionarFila(createSyncItem({ id: 't1' }));
    await SyncService.adicionarFila(createSyncItem({ id: 't2' }));
    await SyncService.adicionarFila(createSyncItem({ id: 't3' }));
    expect(await SyncService.getPendingCount()).toBe(3);
  });
});

/* ────────────── Limite da Fila ────────────── */

describe('SyncService — Limite', () => {
  it('deve rejeitar quando atinge MAX_QUEUE_SIZE (100)', async () => {
    for (let i = 0; i < 100; i++) {
      await SyncService.adicionarFila(createSyncItem({ id: `transfer-${i}` }));
    }
    await expect(
      SyncService.adicionarFila(createSyncItem({ id: 'overflow' }))
    ).rejects.toThrow('Fila de sincronização cheia');
  });
});

/* ────────────── Retry Logic ────────────── */

describe('SyncService — Retry', () => {
  it('_deveRetry deve retornar true para item novo', () => {
    const item = createSyncItem();
    expect(SyncService._deveRetry(item)).toBe(true);
  });

  it('_deveRetry deve retornar false quando tentativas >= max_tentativas', () => {
    const item = createSyncItem({ tentativas: 5, max_tentativas: 5 });
    expect(SyncService._deveRetry(item)).toBe(false);
  });

  it('_deveRetry deve retornar false quando prox_retry está no futuro', () => {
    const future = new Date(Date.now() + 60000).toISOString();
    const item = createSyncItem({ proximo_retry_em: future });
    expect(SyncService._deveRetry(item)).toBe(false);
  });

  it('_deveRetry deve retornar true quando prox_retry já passou', () => {
    const past = new Date(Date.now() - 60000).toISOString();
    const item = createSyncItem({ proximo_retry_em: past });
    expect(SyncService._deveRetry(item)).toBe(true);
  });

  it('_calcularProximoRetry deve retornar data no futuro', () => {
    const proximo = SyncService._calcularProximoRetry(2);
    const date = new Date(proximo);
    expect(date.getTime()).toBeGreaterThan(Date.now());
  });
});

/* ────────────── Sincronização ────────────── */

describe('SyncService — Processamento', () => {
  it('deve processar fila vazia retornando zeros', async () => {
    const result = await SyncService.processarFila();
    expect(result.processados).toBe(0);
    expect(result.sucesso).toBe(0);
    expect(result.falha).toBe(0);
  });

  it('deve retornar erro sem session ativa', async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    await SyncService.adicionarFila(createSyncItem());
    const result = await SyncService.processarFila();
    expect(result.falha).toBe(1);
  });

  it('deve sincronizar com sucesso', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true },
      error: null,
    });
    await SyncService.adicionarFila(createSyncItem());
    const result = await SyncService.processarFila();
    expect(result.sucesso).toBe(1);
    expect(result.falha).toBe(0);
    expect(await SyncService.getPendingCount()).toBe(0);
  });

  it('deve contar como falha quando RPC retorna error', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'RPC error' },
    });
    await SyncService.adicionarFila(createSyncItem());
    const result = await SyncService.processarFila();
    expect(result.falha).toBe(1);
    expect(result.erros).toHaveLength(1);
    expect(result.erros[0].error).toContain('RPC error');
  });

  it('deve contar como falha quando RPC retorna success=false', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, message: 'Pasture locked' },
      error: null,
    });
    await SyncService.adicionarFila(createSyncItem());
    const result = await SyncService.processarFila();
    expect(result.falha).toBe(1);
    expect(result.erros[0].error).toContain('Pasture locked');
  });

  it('deve impedir processamento concorrente (lock)', async () => {
    await SyncService.adicionarFila(createSyncItem({ id: 't1' }));
    await SyncService.adicionarFila(createSyncItem({ id: 't2' }));

    // Inicia primeiro processamento sem await para simular concorrência
    const promise1 = SyncService.processarFila();
    // Aguarda um tick para o lock ser adquirido
    await new Promise(r => setTimeout(r, 50));
    const promise2 = SyncService.processarFila();

    const [, r2] = await Promise.all([promise1, promise2]);
    // O segundo deve retornar {0,0,0} pois o lock está ativo
    expect(r2.processados).toBe(0);
    expect(r2.sucesso).toBe(0);
  });
});
