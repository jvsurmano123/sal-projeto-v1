import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetIdbStore, mockSupabase } from './setup';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

import { toast } from 'sonner';
import { distributionSync } from '@/services/DistributionSync';
import { classificarErroDeSync } from '@/lib/SyncEngine';

const base = {
  lot_id: 'lot-1',
  amount_delivered_kg: 100,
  delivery_date: '2026-07-24T12:00:00.000Z',
  cocho_quality: 'good',
  cocho_bags_added: 5,
};

function mockInsert(resposta: { error: unknown }) {
  const insert = vi.fn().mockResolvedValue(resposta);
  mockSupabase.from.mockReturnValue({ insert });
  return insert;
}

/** Acesso aos membros protegidos do engine, só para teste. */
const engine = distributionSync as unknown as {
  getRetryDelay(retryCount: number): number;
  shouldRetry(item: { id: string; retryCount?: number; lastAttempt?: string }): boolean;
  persistQueue(queue: unknown[]): Promise<void>;
};

const ERRO_RLS = {
  code: '42501',
  message: 'new row violates row-level security policy for table "distributions"',
};

describe('SyncEngine — retry sem congelar', () => {
  beforeEach(() => resetIdbStore());

  it('o intervalo cresce até o teto (1h) e não passa dele', () => {
    expect(engine.getRetryDelay(50)).toBe(3_600_000);
    expect(engine.getRetryDelay(500)).toBe(3_600_000);
  });

  it('item com muitas tentativas volta a ser enviado depois do teto', () => {
    const item = { id: 'x', retryCount: 50 };
    expect(
      engine.shouldRetry({ ...item, lastAttempt: new Date(Date.now() - 61 * 60_000).toISOString() }),
    ).toBe(true);
    expect(
      engine.shouldRetry({ ...item, lastAttempt: new Date(Date.now() - 30 * 60_000).toISOString() }),
    ).toBe(false);
  });

  it('status não marca item antigo como congelado: ele continua "ready" fora do backoff', async () => {
    mockInsert({ error: { code: '50000', message: 'server error' } });
    await distributionSync.addDistribution(base);
    const queue = await distributionSync.getQueue();
    queue[0].retryCount = 20;
    queue[0].lastAttempt = new Date(Date.now() - 2 * 3_600_000).toISOString();
    await engine.persistQueue(queue);

    const status = await distributionSync.getQueueStatus();
    expect(status.ready).toBe(1);
    expect(status.maxRetriesExceeded).toBe(1);
  });
});

describe('SyncEngine — sessão ausente e falta de rede não contam tentativa', () => {
  beforeEach(() => resetIdbStore());

  it('sem sessão: não incrementa retryCount, interrompe a rodada e envia depois', async () => {
    const insert = mockInsert({ error: null });
    await distributionSync.addDistribution(base);
    await distributionSync.addDistribution({ ...base, lot_id: 'lot-2' });

    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    const r1 = await distributionSync.processQueue();
    expect(r1.synced).toBe(0);
    expect(insert).not.toHaveBeenCalled();

    const fila = await distributionSync.getQueue();
    expect(fila).toHaveLength(2);
    expect(fila.every((i) => (i.retryCount ?? 0) === 0)).toBe(true);
    expect(fila[0].adiadoPor).toBe('sem-sessao');
    // Rodada interrompida: o segundo item nem foi tentado
    expect(fila[1].syncError).toBeUndefined();

    // Sessão volta → envia tudo, sem esperar backoff
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'test-user-id' } } },
    });
    const r2 = await distributionSync.processQueue();
    expect(r2.synced).toBe(2);
    expect(await distributionSync.getPendingCount()).toBe(0);
  });

  it('JWT expirado (PGRST301) é tratado como falta de sessão', () => {
    expect(classificarErroDeSync({ code: 'PGRST301', message: 'JWT expired' })).toBe('sem-sessao');
  });

  it('erro de rede é "sem-rede"; 5xx é temporário; RLS é permanente', () => {
    expect(classificarErroDeSync(new TypeError('Failed to fetch'))).toBe('sem-rede');
    expect(classificarErroDeSync({ code: '50000', message: 'server error' })).toBe('temporario');
    expect(classificarErroDeSync(ERRO_RLS)).toBe('permanente');
    expect(classificarErroDeSync({ message: 'x', status: 403 })).toBe('permanente');
    // padrões configurados também valem para PostgrestError (objeto simples)
    expect(classificarErroDeSync({ message: 'insert violates foreign key constraint' }, [/violates foreign key/])).toBe('permanente');
  });
});

describe('SyncEngine — fila de falhas', () => {
  beforeEach(() => resetIdbStore());

  it('erro de RLS não é descartado: vai para a fila de falhas e avisa o usuário', async () => {
    mockInsert({ error: ERRO_RLS });
    await distributionSync.addDistribution({ ...base, farm_id: 'farm-1' });

    const result = await distributionSync.processQueue();
    expect(result.synced).toBe(0);
    expect(await distributionSync.getPendingCount()).toBe(0);

    const falhas = await distributionSync.getFailedItems();
    expect(falhas).toHaveLength(1);
    expect(falhas[0].item.lot_id).toBe('lot-1');
    expect(falhas[0].codigo).toBe('42501');
    expect(falhas[0].motivo).toMatch(/permissão/i);
    expect(await distributionSync.getFailedCount()).toBe(1);
    expect((await distributionSync.getQueueStatus()).falhas).toBe(1);
    expect(toast.error).toHaveBeenCalled();

    // best-effort em sync_logs (não bloqueia a fila)
    await new Promise((r) => setTimeout(r, 0));
    expect(mockSupabase.from.mock.calls.some((c: unknown[]) => c[0] === 'sync_logs')).toBe(true);
  });

  it('tentar de novo devolve o item para a fila e envia', async () => {
    mockInsert({ error: ERRO_RLS });
    const id = await distributionSync.addDistribution(base);
    await distributionSync.processQueue();
    expect(await distributionSync.getFailedCount()).toBe(1);

    mockInsert({ error: null });
    const result = await distributionSync.retryFailedItem(id);
    expect(result?.synced).toBe(1);
    expect(await distributionSync.getFailedCount()).toBe(0);
    expect(await distributionSync.getPendingCount()).toBe(0);
  });

  it('descartar remove da fila de falhas', async () => {
    mockInsert({ error: ERRO_RLS });
    const id = await distributionSync.addDistribution(base);
    await distributionSync.processQueue();

    await distributionSync.discardFailedItem(id);
    expect(await distributionSync.getFailedCount()).toBe(0);
    expect(await distributionSync.getPendingCount()).toBe(0);
  });

  it('backup não ressuscita item que foi para a fila de falhas', async () => {
    mockInsert({ error: ERRO_RLS });
    await distributionSync.addDistribution(base);
    await distributionSync.processQueue();
    expect(await distributionSync.recoverFromBackup()).toBe(0);
    expect(await distributionSync.getPendingCount()).toBe(0);
  });
});

describe('DistributionSync — delivered_by', () => {
  beforeEach(() => resetIdbStore());

  it('usa quem registrou (gravado no item), não a sessão do momento do envio', async () => {
    const insert = mockInsert({ error: null });
    await distributionSync.addDistribution({ ...base, delivered_by: 'tratador-1', farm_id: 'farm-1' });
    await distributionSync.processQueue();

    expect(insert).toHaveBeenCalledTimes(1);
    const payload = insert.mock.calls[0][0];
    expect(payload.delivered_by).toBe('tratador-1');
    // farm_id é só para log; não vai para a tabela
    expect(payload).not.toHaveProperty('farm_id');
  });

  it('item antigo sem delivered_by cai na sessão atual', async () => {
    const insert = mockInsert({ error: null });
    await distributionSync.addDistribution(base);
    await distributionSync.processQueue();
    expect(insert.mock.calls[0][0].delivered_by).toBe('test-user-id');
  });
});
