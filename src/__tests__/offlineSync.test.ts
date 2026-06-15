import { vi } from "vitest";
import { describe, it, expect, beforeEach } from 'vitest';
import {
  addPendingDistribution,
  getPendingDistributions,
  getPendingCount,
  removePendingDistribution,
  clearPendingDistributions,
  getQueueStatus,
  forceSyncPendingData,
  syncPendingData,
} from '@/lib/offlineSync';
import { store, resetIdbStore, mockSupabase } from './setup';

beforeEach(() => {
  resetIdbStore();
});

/* ────────────── Queue Basics ────────────── */

describe('offlineSync — Fila de Distribuições', () => {
  it('deve iniciar com fila vazia', async () => {
    const queue = await getPendingDistributions();
    expect(queue).toEqual([]);
    expect(await getPendingCount()).toBe(0);
  });

  it('deve adicionar uma distribuição na fila', async () => {
    const id = await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 5,
    });
    expect(id).toBeTruthy();
    const queue = await getPendingDistributions();
    expect(queue).toHaveLength(1);
    expect(queue[0].lot_id).toBe('lot-1');
    expect(queue[0].retryCount).toBe(0);
    expect(queue[0].createdAt).toBeTruthy();
  });

  it('deve listar múltiplas distribuições', async () => {
    await addPendingDistribution({
      lot_id: 'lot-1', amount_delivered_kg: 100, delivery_date: '2026-06-15',
      cocho_quality: 'good', cocho_bags_added: 3,
    });
    await addPendingDistribution({
      lot_id: 'lot-2', amount_delivered_kg: 200, delivery_date: '2026-06-15',
      cocho_quality: 'good', cocho_bags_added: 5,
    });
    const queue = await getPendingDistributions();
    expect(queue).toHaveLength(2);
  });

  it('deve retornar contagem correta', async () => {
    expect(await getPendingCount()).toBe(0);
    await addPendingDistribution({
      lot_id: 'lot-1', amount_delivered_kg: 100, delivery_date: '2026-06-15',
      cocho_quality: 'good', cocho_bags_added: 3,
    });
    expect(await getPendingCount()).toBe(1);
  });

  it('deve remover item específico da fila', async () => {
    const id = await addPendingDistribution({
      lot_id: 'lot-1', amount_delivered_kg: 100, delivery_date: '2026-06-15',
      cocho_quality: 'good', cocho_bags_added: 3,
    });
    await removePendingDistribution(id!);
    expect(await getPendingCount()).toBe(0);
  });

  it('deve limpar toda a fila', async () => {
    await addPendingDistribution({
      lot_id: 'lot-1', amount_delivered_kg: 100, delivery_date: '2026-06-15',
      cocho_quality: 'good', cocho_bags_added: 3,
    });
    await addPendingDistribution({
      lot_id: 'lot-2', amount_delivered_kg: 200, delivery_date: '2026-06-15',
      cocho_quality: 'good', cocho_bags_added: 4,
    });
    await clearPendingDistributions();
    expect(await getPendingCount()).toBe(0);
  });
});

/* ────────────── Validation ────────────── */

describe('offlineSync — Validação', () => {
  it('deve rejeitar distribuição sem lot_id', async () => {
    await expect(addPendingDistribution({
      lot_id: '',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 3,
    })).rejects.toThrow('lot_id é obrigatório');
  });

  it('deve rejeitar quantidade negativa', async () => {
    await expect(addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: -1,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 3,
    })).rejects.toThrow('Quantidade deve ser positiva');
  });

  it('deve rejeitar quantidade zero', async () => {
    await expect(addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 0,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 3,
    })).rejects.toThrow('Quantidade deve ser positiva');
  });

  it('deve rejeitar quantidade acima do limite (50.000 kg)', async () => {
    await expect(addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 50001,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 3,
    })).rejects.toThrow('Quantidade excede limite máximo');
  });

  it('deve rejeitar sem delivery_date', async () => {
    await expect(addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '',
      cocho_quality: 'good',
      cocho_bags_added: 3,
    })).rejects.toThrow('Data de entrega é obrigatória');
  });

  it('deve rejeitar sem cocho_quality', async () => {
    await expect(addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: undefined as any,
      cocho_bags_added: 3,
    })).rejects.toThrow('Qualidade do cocho é obrigatória');
  });

  it('deve validar campos do reservatório quando has_reservoir=true', async () => {
    await expect(addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      has_reservoir: true,
      cocho_bags_added: 3,
    })).rejects.toThrow('Quantidades do reservatório são obrigatórias');
  });

  it('deve rejeitar cocho_bags_added negativo', async () => {
    await expect(addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: -1,
    })).rejects.toThrow('não pode ser negativa');
  });
});

/* ────────────── Anti-Duplicação ────────────── */

describe('offlineSync — Anti-Duplicação', () => {
  it('deve detectar duplicata com mesmo lot_id + quantidade em 10s', async () => {
    const firstId = await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    const secondId = await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    // Deve retornar o mesmo ID (não adicionou duplicado)
    expect(secondId).toBe(firstId);
    expect(await getPendingCount()).toBe(1);
  });

  it('NÃO deve considerar duplicata com quantidade diferente', async () => {
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 150,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    expect(await getPendingCount()).toBe(2);
  });

  it('NÃO deve considerar duplicata com lot_id diferente', async () => {
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    await addPendingDistribution({
      lot_id: 'lot-2',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    expect(await getPendingCount()).toBe(2);
  });
});

/* ────────────── Limite da Fila ────────────── */

describe('offlineSync — Limite da Fila', () => {
  it('deve rejeitar quando a fila atinge MAX_QUEUE_SIZE (200)', async () => {
    // Preenche a fila até 200
    for (let i = 0; i < 200; i++) {
      await addPendingDistribution({
        lot_id: `lot-${i}`,
        amount_delivered_kg: 100 + i,
        delivery_date: '2026-06-15',
        cocho_quality: 'good',
        cocho_bags_added: 2,
      });
    }
    expect(await getPendingCount()).toBe(200);

    // A 201ª deve falhar
    await expect(addPendingDistribution({
      lot_id: 'lot-overflow',
      amount_delivered_kg: 10000,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    })).rejects.toThrow('Fila de sincronização cheia');
  });
});

/* ────────────── Queue Status ────────────── */

describe('offlineSync — Queue Status', () => {
  it('deve retornar status vazio quando fila está vazia', async () => {
    const status = await getQueueStatus();
    expect(status.total).toBe(0);
    expect(status.ready).toBe(0);
    expect(status.oldestItem).toBeNull();
  });

  it('deve retornar status com distribuições prontas', async () => {
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    const status = await getQueueStatus();
    expect(status.total).toBe(1);
    expect(status.ready).toBe(1);
    expect(status.inBackoff).toBe(0);
    expect(status.oldestItem).toBeTruthy();
  });
});

/* ────────────── Sincronização ────────────── */

describe('offlineSync — Sync', () => {
  it('deve retornar {0,0,0} quando fila está vazia', async () => {
    const result = await syncPendingData();
    expect(result).toEqual({ synced: 0, failed: 0, total: 0 });
  });

  it('deve retornar sem session', async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    const result = await syncPendingData();
    expect(result.failed).toBe(1);
  });

  it('deve sincronizar com sucesso quando há session', async () => {
    mockSupabase.from.mockReturnValue({
      insert: vi.fn().mockResolvedValue({ error: null }),
    });
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    const result = await syncPendingData();
    expect(result.synced).toBe(1);
    expect(result.failed).toBe(0);
    // Item deve ter sido removido após sync
    expect(await getPendingCount()).toBe(0);
  });

  it('deve tratar unique violation (23505) como sucesso', async () => {
    mockSupabase.from.mockReturnValue({
      insert: vi.fn().mockResolvedValue({
        error: { code: '23505', message: 'duplicate key' },
      }),
    });
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    const result = await syncPendingData();
    // Unique violation = item removed = synced
    expect(result.synced).toBe(1);
    expect(await getPendingCount()).toBe(0);
  });

  it('deve incrementar retryCount ao falhar', async () => {
    mockSupabase.from.mockReturnValue({
      insert: vi.fn().mockResolvedValue({
        error: { code: '50000', message: 'server error' },
      }),
    });
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    const result = await syncPendingData();
    expect(result.failed).toBe(1);
    // Item deve ter retryCount incrementado
    const queue = await getPendingDistributions();
    expect(queue[0].retryCount).toBe(1);
    expect(queue[0].syncError).toBeTruthy();
  });
});

/* ────────────── Force Sync ────────────── */

describe('offlineSync — Force Sync', () => {
  it('deve resetar retryCount e tentar sincronizar', async () => {
    mockSupabase.from.mockReturnValue({
      insert: vi.fn().mockResolvedValue({ error: null }),
    });
    // Adiciona item que já falhou várias vezes
    await addPendingDistribution({
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
    });
    // Simula estado de retry falho
    store.set('pending_distributions_queue', [{
      lot_id: 'lot-1',
      amount_delivered_kg: 100,
      delivery_date: '2026-06-15',
      cocho_quality: 'good',
      cocho_bags_added: 2,
      id: 'test-1',
      retryCount: 5,
      lastAttempt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    }]);

    const result = await forceSyncPendingData();
    expect(result.synced).toBe(1);
  });
});
