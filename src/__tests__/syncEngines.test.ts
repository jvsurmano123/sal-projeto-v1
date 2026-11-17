import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetIdbStore, mockSupabase, store } from './setup';

// =============================================================================
// DistributionSync
// =============================================================================
import { distributionSync, DistributionSync } from '@/services/DistributionSync';

describe('DistributionSync', () => {
  beforeEach(() => {
    resetIdbStore();
  });

  describe('Offline Queue', () => {
    it('deve adicionar item na fila e verificar que está na fila', async () => {
      const baseData = {
        lot_id: 'lot-1',
        amount_delivered_kg: 100,
        delivery_date: '2026-07-24',
        cocho_quality: 'good',
        cocho_bags_added: 5,
      };
      const id = await distributionSync.addDistribution(baseData);
      expect(id).toBeTruthy();
      const queue = await distributionSync.getQueue();
      expect(queue).toHaveLength(1);
      expect(queue[0].lot_id).toBe('lot-1');
      expect(queue[0].amount_delivered_kg).toBe(100);
      expect(queue[0].retryCount).toBe(0);
      expect(queue[0].createdAt).toBeTruthy();
    });

    it('deve processar fila online e remover item após sucesso', async () => {
      mockSupabase.from.mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: null }),
      });

      await distributionSync.addDistribution({
        lot_id: 'lot-1',
        amount_delivered_kg: 100,
        delivery_date: '2026-07-24',
        cocho_quality: 'good',
        cocho_bags_added: 5,
      });

      const result = await distributionSync.processQueue();
      expect(result.synced).toBe(1);
      expect(result.failed).toBe(0);

      const queue = await distributionSync.getQueue();
      expect(queue).toHaveLength(0);
    });

    it('deve manter item na fila quando syncItem falha com erro retryable', async () => {
      mockSupabase.from.mockReturnValue({
        insert: vi.fn().mockResolvedValue({
          error: { code: '50000', message: 'server error' },
        }),
      });

      await distributionSync.addDistribution({
        lot_id: 'lot-1',
        amount_delivered_kg: 100,
        delivery_date: '2026-07-24',
        cocho_quality: 'good',
        cocho_bags_added: 5,
      });

      const result = await distributionSync.processQueue();
      expect(result.failed).toBe(1);

      const queue = await distributionSync.getQueue();
      expect(queue).toHaveLength(1);
      expect(queue[0].retryCount).toBe(1);
      expect(queue[0].lastAttempt).toBeTruthy();
      expect(queue[0].syncError).toBeTruthy();
    });
  });

  describe('Idempotência', () => {
    it('deve retornar o mesmo ID ao adicionar o mesmo item 2x (anti-dup)', async () => {
      const data = {
        lot_id: 'lot-1',
        amount_delivered_kg: 100,
        delivery_date: '2026-07-24',
        cocho_quality: 'good',
        cocho_bags_added: 5,
      };
      const id1 = await distributionSync.addDistribution(data);
      const id2 = await distributionSync.addDistribution(data);
      expect(id2).toBe(id1);
      expect(await distributionSync.getPendingCount()).toBe(1);
    });

    it('deve tratar unique violation (23505) como sucesso', async () => {
      mockSupabase.from.mockReturnValue({
        insert: vi.fn().mockResolvedValue({
          error: { code: '23505', message: 'duplicate key' },
        }),
      });

      await distributionSync.addDistribution({
        lot_id: 'lot-1',
        amount_delivered_kg: 100,
        delivery_date: '2026-07-24',
        cocho_quality: 'good',
        cocho_bags_added: 5,
      });

      const result = await distributionSync.processQueue();
      // 23505 = item already synced, treated as success
      expect(result.synced).toBe(1);
      expect(await distributionSync.getPendingCount()).toBe(0);
    });
  });

  describe('Limite da Fila (MAX_QUEUE_SIZE)', () => {
    it('deve lançar erro ao exceder 200 itens', async () => {
      for (let i = 0; i < 200; i++) {
        await distributionSync.addDistribution({
          lot_id: `lot-${i}`,
          amount_delivered_kg: 100 + i,
          delivery_date: '2026-07-24',
          cocho_quality: 'good',
          cocho_bags_added: 2,
        });
      }
      expect(await distributionSync.getPendingCount()).toBe(200);

      await expect(
        distributionSync.addDistribution({
          lot_id: 'lot-overflow',
          amount_delivered_kg: 10000,
          delivery_date: '2026-07-24',
          cocho_quality: 'good',
          cocho_bags_added: 2,
        }),
      ).rejects.toThrow('Fila de sincronização cheia');
    });
  });

  describe('Retry com backoff', () => {
    it('não congela item que passou de maxRetries: continua reenviando com backoff', async () => {
      mockSupabase.from.mockReturnValue({
        insert: vi.fn().mockResolvedValue({
          error: { code: '50000', message: 'server error' },
        }),
      });

      await distributionSync.addDistribution({
        lot_id: 'lot-1',
        amount_delivered_kg: 100,
        delivery_date: '2026-07-24',
        cocho_quality: 'good',
        cocho_bags_added: 5,
      });

      // Já passou de maxRetries (5) e a última tentativa foi há 2h (> teto de 1h)
      const queue = await distributionSync.getQueue();
      queue[0].retryCount = 5;
      queue[0].lastAttempt = new Date(Date.now() - 2 * 3_600_000).toISOString();
      await distributionSync['persistQueue'](queue);

      const result = await distributionSync.processQueue();
      // Antes o item ficava congelado (synced=0, failed=0). Agora é reenviado.
      expect(result.failed).toBe(1);
      const after = await distributionSync.getQueue();
      expect(after).toHaveLength(1);
      expect(after[0].retryCount).toBe(6);
    });
  });

  describe('Jitter no delay de retry', () => {
    it('deve retornar delays com jitter (variação ±25%)', () => {
      // Access the protected method via prototype
      const engine = distributionSync as any;
      const delays: number[] = [];
      for (let i = 0; i < 20; i++) {
        delays.push(engine.getRetryDelay(2));
      }
      // All delays should be within ±25% of baseDelay (baseRetryMs * 2^2 = 30000 * 4 = 120000)
      const baseExpected = 30000 * 4; // 120000
      const minExpected = baseExpected * 0.75;
      const maxExpected = Math.min(baseExpected * 1.25, 3_600_000);
      for (const d of delays) {
        expect(d).toBeGreaterThanOrEqual(minExpected);
        expect(d).toBeLessThanOrEqual(maxExpected);
      }
      // At least some should differ from each other (jitter works)
      const uniqueDelays = new Set(delays.map(d => Math.round(d)));
      expect(uniqueDelays.size).toBeGreaterThan(1);
    });
  });

  describe('Validação', () => {
    it('deve rejeitar lot_id vazio', async () => {
      await expect(
        distributionSync.addDistribution({
          lot_id: '',
          amount_delivered_kg: 100,
          delivery_date: '2026-07-24',
          cocho_quality: 'good',
          cocho_bags_added: 5,
        }),
      ).rejects.toThrow('lot_id é obrigatório');
    });

    it('deve rejeitar quantidade zero', async () => {
      await expect(
        distributionSync.addDistribution({
          lot_id: 'lot-1',
          amount_delivered_kg: 0,
          delivery_date: '2026-07-24',
          cocho_quality: 'good',
          cocho_bags_added: 5,
        }),
      ).rejects.toThrow('Quantidade deve ser positiva');
    });

    it('deve rejeitar quantidade acima de 50000', async () => {
      await expect(
        distributionSync.addDistribution({
          lot_id: 'lot-1',
          amount_delivered_kg: 50001,
          delivery_date: '2026-07-24',
          cocho_quality: 'good',
          cocho_bags_added: 5,
        }),
      ).rejects.toThrow('Quantidade excede limite máximo');
    });

    it('deve rejeitar sem delivery_date', async () => {
      await expect(
        distributionSync.addDistribution({
          lot_id: 'lot-1',
          amount_delivered_kg: 100,
          delivery_date: '',
          cocho_quality: 'good',
          cocho_bags_added: 5,
        }),
      ).rejects.toThrow('Data de entrega é obrigatória');
    });
  });

  describe('Force Sync', () => {
    it('deve resetar retryCount e tentar sincronizar', async () => {
      mockSupabase.from.mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: null }),
      });

      // Add item with exhausted retries
      await distributionSync.addDistribution({
        lot_id: 'lot-1',
        amount_delivered_kg: 100,
        delivery_date: '2026-07-24',
        cocho_quality: 'good',
        cocho_bags_added: 5,
      });

      const queue = await distributionSync.getQueue();
      queue[0].retryCount = 5;
      queue[0].lastAttempt = new Date().toISOString();
      await distributionSync['persistQueue'](queue);

      const result = await distributionSync.forceSyncAll();
      expect(result.synced).toBe(1);
    });
  });

  describe('Queue Status', () => {
    it('deve retornar status com métricas corretas', async () => {
      await distributionSync.addDistribution({
        lot_id: 'lot-1',
        amount_delivered_kg: 100,
        delivery_date: '2026-07-24',
        cocho_quality: 'good',
        cocho_bags_added: 5,
      });

      const status = await distributionSync.getQueueStatus();
      expect(status.total).toBe(1);
      expect(status.ready).toBe(1);
      expect(status.inBackoff).toBe(0);
      expect(status.maxRetriesExceeded).toBe(0);
      expect(status.oldestItem).toBeTruthy();
    });
  });

  describe('Singleton', () => {
    it('deve retornar sempre a mesma instância', () => {
      const a = DistributionSync.getInstance();
      const b = DistributionSync.getInstance();
      expect(a).toBe(b);
    });
  });
});

// =============================================================================
// TransferSync
// =============================================================================
import { transferSync, TransferSync } from '@/services/TransferSync';
import type { SyncQueueItem } from '@/types';

function createTransferItem(overrides: Partial<SyncQueueItem> = {}): SyncQueueItem {
  return {
    id: 'transfer-1',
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
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('TransferSync', () => {
  beforeEach(() => {
    resetIdbStore();
  });

  describe('Queue Management', () => {
    it('deve adicionar item na fila', async () => {
      const item = createTransferItem();
      const id = await transferSync.addTransfer(item);
      expect(id).toBe('transfer-1');

      const queue = await transferSync.getQueue();
      expect(queue).toHaveLength(1);
    });

    it('deve listar pendentes', async () => {
      await transferSync.addTransfer(createTransferItem({ id: 't1' }));
      await transferSync.addTransfer(createTransferItem({ id: 't2' }));
      const pendentes = await transferSync.listarPendentes();
      expect(pendentes).toHaveLength(2);
    });

    it('deve remover item da fila', async () => {
      await transferSync.addTransfer(createTransferItem({ id: 't1' }));
      await transferSync.removerDaFila('t1');
      expect(await transferSync.getPendingCount()).toBe(0);
    });
  });

  describe('Sincronização', () => {
    it('deve sincronizar com sucesso via RPC', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: { success: true },
        error: null,
      });

      await transferSync.addTransfer(createTransferItem());
      const result = await transferSync.processQueue();
      expect(result.synced).toBe(1);
      expect(await transferSync.getPendingCount()).toBe(0);
    });

    it('deve falhar quando RPC retorna error', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: null,
        error: { message: 'RPC error' },
      });

      await transferSync.addTransfer(createTransferItem());
      const result = await transferSync.processQueue();
      expect(result.failed).toBe(1);
    });

    it('deve falhar quando RPC retorna success=false', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: { success: false, message: 'Pasture locked' },
        error: null,
      });

      await transferSync.addTransfer(createTransferItem());
      const result = await transferSync.processQueue();
      expect(result.failed).toBe(1);
    });

    it('erro de rede NÃO conta como tentativa (item fica adiado)', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Failed to fetch'));

      await transferSync.addTransfer(createTransferItem());
      const result = await transferSync.processQueue();
      expect(result.failed).toBe(1);

      const queue = await transferSync.getQueue();
      const item = queue[0] as SyncQueueItem & { retryCount?: number; adiadoPor?: string; syncError?: string };
      expect(item.retryCount).toBe(0);
      expect(item.adiadoPor).toBe('sem-rede');
      expect(item.syncError).toContain('Failed to fetch');
    });

    it('deve processar fila vazia retornando zeros', async () => {
      const result = await transferSync.processQueue();
      expect(result.synced).toBe(0);
      expect(result.failed).toBe(0);
      expect(result.total).toBe(0);
    });
  });

  describe('Limite da Fila', () => {
    it('deve rejeitar ao exceder MAX_QUEUE_SIZE (100)', async () => {
      for (let i = 0; i < 100; i++) {
        await transferSync.addTransfer(createTransferItem({ id: `transfer-${i}` }));
      }
      await expect(
        transferSync.addTransfer(createTransferItem({ id: 'overflow' })),
      ).rejects.toThrow('Fila de sincronização cheia');
    });
  });

  describe('Legacy API (processarFila)', () => {
    it('deve retornar formato ProcessarFilaOutput', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: { success: true },
        error: null,
      });

      await transferSync.addTransfer(createTransferItem());
      const result = await transferSync.processarFila();
      expect(result.sucesso).toBe(1);
      expect(result.falha).toBe(0);
      expect(result.processados).toBe(1);
    });
  });

  describe('Singleton', () => {
    it('deve retornar sempre a mesma instância', () => {
      const a = TransferSync.getInstance();
      const b = TransferSync.getInstance();
      expect(a).toBe(b);
    });
  });
});

// =============================================================================
// ConfinementSync
// =============================================================================
import { confinementSync } from '@/features/confinement/services/confinementSync';

describe('ConfinementSync', () => {
  beforeEach(() => {
    resetIdbStore();
  });

  describe('Offline Queue', () => {
    it('deve adicionar confinamento na fila offline', async () => {
      const id = await confinementSync.addPendingConfinement({
        farm_id: 'farm-1',
        retiro_id: 'retiro-1',
        year: 2026,
        month: 7,
        num_animals: 100,
      });
      expect(id).toBeTruthy();

      const queue = await confinementSync.getQueue();
      expect(queue).toHaveLength(1);
      expect(queue[0].farm_id).toBe('farm-1');
    });

    it('deve sincronizar online com sucesso', async () => {
      mockSupabase.from.mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: null }),
      });

      await confinementSync.addPendingConfinement({
        farm_id: 'farm-1',
        retiro_id: 'retiro-1',
        year: 2026,
        month: 7,
        num_animals: 100,
      });

      const result = await confinementSync.syncPendingConfinements();
      expect(result.synced).toBe(1);
      expect(await confinementSync.getPendingCount()).toBe(0);
    });

    it('deve tratar unique violation (23505) como já sincronizado', async () => {
      mockSupabase.from.mockReturnValue({
        insert: vi.fn().mockResolvedValue({
          error: { code: '23505', message: 'duplicate key' },
        }),
      });

      await confinementSync.addPendingConfinement({
        farm_id: 'farm-1',
        retiro_id: 'retiro-1',
        year: 2026,
        month: 7,
        num_animals: 100,
      });

      const result = await confinementSync.syncPendingConfinements();
      expect(result.synced).toBe(1);
      expect(await confinementSync.getPendingCount()).toBe(0);
    });
  });

  describe('Validação', () => {
    it('deve rejeitar sem farm_id', async () => {
      await expect(
        confinementSync.addPendingConfinement({
          farm_id: '',
          retiro_id: 'retiro-1',
          year: 2026,
          month: 7,
          num_animals: 100,
        }),
      ).rejects.toThrow('Fazenda não identificada');
    });

    it('deve rejeitar sem retiro_id', async () => {
      await expect(
        confinementSync.addPendingConfinement({
          farm_id: 'farm-1',
          retiro_id: '',
          year: 2026,
          month: 7,
          num_animals: 100,
        }),
      ).rejects.toThrow('Retiro é obrigatório');
    });

    it('deve rejeitar ano inválido', async () => {
      await expect(
        confinementSync.addPendingConfinement({
          farm_id: 'farm-1',
          retiro_id: 'retiro-1',
          year: 1800,
          month: 7,
          num_animals: 100,
        }),
      ).rejects.toThrow('Ano inválido');
    });

    it('deve rejeitar mês inválido', async () => {
      await expect(
        confinementSync.addPendingConfinement({
          farm_id: 'farm-1',
          retiro_id: 'retiro-1',
          year: 2026,
          month: 13,
          num_animals: 100,
        }),
      ).rejects.toThrow('Mês inválido');
    });

    it('deve rejeitar num_animals = 0', async () => {
      await expect(
        confinementSync.addPendingConfinement({
          farm_id: 'farm-1',
          retiro_id: 'retiro-1',
          year: 2026,
          month: 7,
          num_animals: 0,
        }),
      ).rejects.toThrow('Número de animais deve ser positivo');
    });
  });

  describe('Anti-Duplicação', () => {
    it('deve evitar duplicata com mesmo retiro + mês/ano + num_animals em 10s', async () => {
      const data = {
        farm_id: 'farm-1',
        retiro_id: 'retiro-1',
        year: 2026,
        month: 7,
        num_animals: 100,
      };
      const id1 = await confinementSync.addPendingConfinement(data);
      const id2 = await confinementSync.addPendingConfinement(data);
      expect(id2).toBe(id1);
      expect(await confinementSync.getPendingCount()).toBe(1);
    });
  });
});

// =============================================================================
// ReplacementSync
// =============================================================================
import { replacementSync } from '@/features/replacement/services/replacementSync';

describe('ReplacementSync', () => {
  beforeEach(() => {
    resetIdbStore();
  });

  describe('Offline Queue', () => {
    it('deve adicionar replacement na fila', async () => {
      const id = await replacementSync.addPendingReplacement({
        farm_id: 'farm-1',
        retiro_id: 'retiro-1',
        year: 2026,
        month: 7,
        num_animals: 50,
      });
      expect(id).toBeTruthy();

      const queue = await replacementSync.getQueue();
      expect(queue).toHaveLength(1);
      expect(queue[0].farm_id).toBe('farm-1');
      expect(queue[0].num_animals).toBe(50);
    });

    it('deve sincronizar online via upsert com sucesso', async () => {
      mockSupabase.from.mockReturnValue({
        upsert: vi.fn().mockResolvedValue({ error: null }),
      });

      await replacementSync.addPendingReplacement({
        farm_id: 'farm-1',
        retiro_id: 'retiro-1',
        year: 2026,
        month: 7,
        num_animals: 50,
      });

      const result = await replacementSync.processQueue();
      expect(result.synced).toBe(1);
      expect(await replacementSync.getPendingCount()).toBe(0);
    });

    it('deve tratar unique violation (23505) como sucesso', async () => {
      mockSupabase.from.mockReturnValue({
        upsert: vi.fn().mockResolvedValue({
          error: { code: '23505', message: 'duplicate key' },
        }),
      });

      await replacementSync.addPendingReplacement({
        farm_id: 'farm-1',
        retiro_id: 'retiro-1',
        year: 2026,
        month: 7,
        num_animals: 50,
      });

      const result = await replacementSync.processQueue();
      expect(result.synced).toBe(1);
    });
  });

  describe('Validação', () => {
    it('deve rejeitar sem farm_id', async () => {
      await expect(
        replacementSync.addPendingReplacement({
          farm_id: '',
          retiro_id: 'retiro-1',
          year: 2026,
          month: 7,
          num_animals: 50,
        }),
      ).rejects.toThrow('Fazenda não identificada');
    });

    it('deve rejeitar num_animals zero', async () => {
      await expect(
        replacementSync.addPendingReplacement({
          farm_id: 'farm-1',
          retiro_id: 'retiro-1',
          year: 2026,
          month: 7,
          num_animals: 0,
        }),
      ).rejects.toThrow('Quantidade de animais deve ser positiva');
    });

    it('deve rejeitar num_animals > 100000', async () => {
      await expect(
        replacementSync.addPendingReplacement({
          farm_id: 'farm-1',
          retiro_id: 'retiro-1',
          year: 2026,
          month: 7,
          num_animals: 100001,
        }),
      ).rejects.toThrow('Quantidade de animais excede limite máximo');
    });
  });

  describe('Anti-Duplicação', () => {
    it('deve evitar duplicata com mesmo farm + retiro + mês/ano em 10s', async () => {
      const data = {
        farm_id: 'farm-1',
        retiro_id: 'retiro-1',
        year: 2026,
        month: 7,
        num_animals: 50,
      };
      const id1 = await replacementSync.addPendingReplacement(data);
      const id2 = await replacementSync.addPendingReplacement(data);
      expect(id2).toBe(id1);
      expect(await replacementSync.getPendingCount()).toBe(1);
    });
  });
});

// =============================================================================
// MortalitySync
// =============================================================================
import { mortalitySync } from '@/features/mortality/services/mortalitySync';

describe('MortalitySync', () => {
  beforeEach(() => {
    resetIdbStore();
  });

  describe('Offline Queue', () => {
    it('deve adicionar morte offline com idempotency_key', async () => {
      const id = await mortalitySync.addPendingDeath(
        'farm-1',
        {
          lot_id: 'lot-1',
          quantity: 2,
          death_date: '2026-07-24',
          cause: 'doenca',
        },
        'user-1',
        'Test User',
      );
      expect(id).toBeTruthy();

      const queue = await mortalitySync.getQueue();
      expect(queue).toHaveLength(1);
      expect(queue[0].farm_id).toBe('farm-1');
      expect(queue[0].idempotency_key).toBeTruthy();
      expect(queue[0].registered_by).toBe('user-1');
    });

    it('deve enviar idempotency_key via RPC ao sincronizar', async () => {
      const rpcSpy = vi.fn().mockResolvedValue({ data: { success: true, code: 'MORTE_REGISTRADA', message: 'ok' }, error: null });
      mockSupabase.rpc = rpcSpy;

      await mortalitySync.addPendingDeath(
        'farm-1',
        {
          lot_id: 'lot-1',
          quantity: 2,
          death_date: '2026-07-24',
          cause: 'doenca',
        },
        'user-1',
        'Test User',
      );

      await mortalitySync.processQueue();

      expect(rpcSpy).toHaveBeenCalledWith(
        'registrar_morte',
        expect.objectContaining({
          p_farm_id: 'farm-1',
          p_lot_id: 'lot-1',
          p_quantity: 2,
          p_idempotency_key: expect.any(String),
        }),
      );
    });

    it('deve ter idempotency_key única para cada chamada', async () => {
      mockSupabase.rpc = vi.fn().mockResolvedValue({ data: { success: true, code: 'MORTE_REGISTRADA', message: 'ok' }, error: null });

      const key1 = await mortalitySync.addPendingDeath(
        'farm-1',
        { lot_id: 'lot-1', quantity: 2, death_date: '2026-07-24', cause: 'doenca' },
        'user-1',
        'Test User',
      );

      await mortalitySync.processQueue();
      await mortalitySync.clearQueue();

      const key2 = await mortalitySync.addPendingDeath(
        'farm-1',
        { lot_id: 'lot-1', quantity: 2, death_date: '2026-07-24', cause: 'doenca' },
        'user-1',
        'Test User',
      );

      expect(key1).not.toBe(key2);
    });

    it('deve remover item após sincronização bem-sucedida', async () => {
      mockSupabase.rpc = vi.fn().mockResolvedValue({ data: { success: true, code: 'MORTE_REGISTRADA', message: 'ok' }, error: null });

      await mortalitySync.addPendingDeath(
        'farm-1',
        { lot_id: 'lot-1', quantity: 2, death_date: '2026-07-24', cause: 'doenca' },
        'user-1',
        'Test User',
      );

      const result = await mortalitySync.processQueue();
      expect(result.synced).toBe(1);
      expect(await mortalitySync.getPendingCount()).toBe(0);
    });

    it('deve manter item na fila com retryCount incrementado em falha', async () => {
      mockSupabase.rpc = vi.fn().mockRejectedValue(new Error('Internal Server Error'));

      await mortalitySync.addPendingDeath(
        'farm-1',
        { lot_id: 'lot-1', quantity: 2, death_date: '2026-07-24', cause: 'doenca' },
        'user-1',
        'Test User',
      );

      const result = await mortalitySync.processQueue();
      expect(result.failed).toBe(1);

      const queue = await mortalitySync.getQueue();
      expect(queue[0].retryCount).toBe(1);
      expect(queue[0].syncError).toContain('Internal Server Error');
    });
  });
});

// =============================================================================
// batchSync (Supplements)
// =============================================================================
import { batchSync } from '@/features/supplements/services/batchSync';

describe('batchSync', () => {
  beforeEach(() => {
    resetIdbStore();
    // Clear the batch queue manually
    store.delete('pending_batches_queue');
  });

  const validBatchInput = {
    farm_id: 'farm-1',
    supplement_id: 'supp-1',
    batch_name: 'Batch 001',
    batch_date: '2026-07-24',
    total_cost: 1500,
    bags_produced: 10,
    bag_weight_kg: 25,
    notes: null,
    created_by: 'user-1',
    ingredients: [
      { ingredient_id: 'ing-1', quantity_used: 50, unit_cost_at_time: 10 },
      { ingredient_id: 'ing-2', quantity_used: 100, unit_cost_at_time: 5 },
    ],
  };

  describe('Online — Criação', () => {
    it('deve criar batida online com sucesso', async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: { success: true, batch_id: 'batch-uuid-1' },
        error: null,
      });

      const result = await batchSync.createBatch(validBatchInput);
      expect(result.status).toBe('saved');
      expect(result.batch_id).toBe('batch-uuid-1');
    });
  });

  describe('Offline — Enfileiramento', () => {
    it('deve enfileirar batida offline com status pending', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Failed to fetch'));

      const result = await batchSync.createBatch(validBatchInput);
      expect(result.status).toBe('pending');
      expect(result.message).toContain('Sem conexão');

      const pendingCount = await batchSync.getPendingCount();
      expect(pendingCount).toBe(1);
    });

    it('deve sincronizar pendentes com sucesso', async () => {
      // First: fail to create (offline)
      mockSupabase.rpc.mockRejectedValue(new Error('Failed to fetch'));
      await batchSync.createBatch(validBatchInput);

      // Then: sync succeeds
      mockSupabase.rpc.mockResolvedValue({
        data: { success: true, batch_id: 'batch-uuid-2' },
        error: null,
      });

      const result = await batchSync.syncPendingBatches();
      expect(result.synced).toBe(1);
      expect(await batchSync.getPendingCount()).toBe(0);
    });

    it('deve remover item da fila após sync bem-sucedido', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Failed to fetch'));
      await batchSync.createBatch(validBatchInput);

      mockSupabase.rpc.mockResolvedValue({
        data: { success: true, batch_id: 'batch-uuid-3' },
        error: null,
      });

      await batchSync.syncPendingBatches();
      expect(await batchSync.getPendingCount()).toBe(0);
    });
  });

  describe('Validação', () => {
    it('deve rejeitar ingredientes vazios', async () => {
      const result = await batchSync.createBatch({
        ...validBatchInput,
        ingredients: [],
      });
      expect(result.status).toBe('failed');
      expect(result.message).toContain('ingrediente');
    });

    it('deve rejeitar quantidade negativa nos ingredientes', async () => {
      const result = await batchSync.createBatch({
        ...validBatchInput,
        ingredients: [
          { ingredient_id: 'ing-1', quantity_used: -10, unit_cost_at_time: 10 },
        ],
      });
      expect(result.status).toBe('failed');
      expect(result.message).toContain('quantidade');
    });

    it('deve rejeitar sem ingredient_id', async () => {
      const result = await batchSync.createBatch({
        ...validBatchInput,
        ingredients: [
          { ingredient_id: '', quantity_used: 10, unit_cost_at_time: 10 },
        ],
      });
      expect(result.status).toBe('failed');
      expect(result.message).toContain('Ingrediente sem ID');
    });

    it('deve rejeitar sem farm_id', async () => {
      const result = await batchSync.createBatch({
        ...validBatchInput,
        farm_id: '',
      });
      expect(result.status).toBe('failed');
      expect(result.message).toContain('Fazenda não identificada');
    });

    it('deve rejeitar sem supplement_id', async () => {
      const result = await batchSync.createBatch({
        ...validBatchInput,
        supplement_id: '',
      });
      expect(result.status).toBe('failed');
      expect(result.message).toContain('Suplemento é obrigatório');
    });
  });

  describe('Fila Cheia', () => {
    it('deve rejeitar quando fila atinge MAX_QUEUE_SIZE (50)', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Failed to fetch'));

      // Fill queue to 50
      for (let i = 0; i < 50; i++) {
        await batchSync.createBatch({
          ...validBatchInput,
          batch_name: `Batch ${i}`,
        });
      }
      expect(await batchSync.getPendingCount()).toBe(50);

      // 51st should fail
      const result = await batchSync.createBatch(validBatchInput);
      expect(result.status).toBe('failed');
      expect(result.message).toContain('Fila de sincronização cheia');
    });
  });

  describe('Retry Logic', () => {
    it('deve abandonar item com retryCount >= MAX_RETRIES', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Failed to fetch'));

      // Create one pending item
      await batchSync.createBatch(validBatchInput);

      // Manually set retryCount to MAX_RETRIES
      const queue = await batchSync.listPending();
      queue[0].retryCount = 5;
      store.set('pending_batches_queue', queue);

      // Sync should skip it (shouldRetry returns false)
      // After sync, it should be removed as permanently failed
      await batchSync.syncPendingBatches();
      expect(await batchSync.getPendingCount()).toBe(0);
    });
  });

  describe('Erros Definitivos', () => {
    it('deve retornar failed para ESTOQUE_INSUFICIENTE', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('ESTOQUE_INSUFICIENTE: Ingrediente X sem estoque'));

      const result = await batchSync.createBatch(validBatchInput);
      expect(result.status).toBe('failed');
      expect(result.message).toContain('ESTOQUE_INSUFICIENTE');
    });

    it('deve retornar failed para INGREDIENTE_NAO_ENCONTRADO', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('INGREDIENTE_NAO_ENCONTRADO: ID inválido'));

      const result = await batchSync.createBatch(validBatchInput);
      expect(result.status).toBe('failed');
      expect(result.message).toContain('INGREDIENTE_NAO_ENCONTRADO');
    });
  });

  describe('Queue Management', () => {
    it('deve limpar toda a fila', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Failed to fetch'));
      await batchSync.createBatch(validBatchInput);
      await batchSync.createBatch({ ...validBatchInput, batch_name: 'Batch 2' });

      expect(await batchSync.getPendingCount()).toBe(2);
      await batchSync.clearQueue();
      expect(await batchSync.getPendingCount()).toBe(0);
    });

    it('deve remover item específico da fila', async () => {
      mockSupabase.rpc.mockRejectedValue(new Error('Failed to fetch'));
      await batchSync.createBatch(validBatchInput);
      await batchSync.createBatch({ ...validBatchInput, batch_name: 'Batch 2' });

      const queue = await batchSync.listPending();
      await batchSync.remove(queue[0].id);
      expect(await batchSync.getPendingCount()).toBe(1);
    });
  });
});
