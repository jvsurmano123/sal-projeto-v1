/**
 * Batidas offline recusadas pelo servidor não somem: vão para a lista de conflitos.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { store, resetIdbStore, mockSupabase } from './setup';
import { batchSync } from '@/features/supplements/services/batchSync';

const entrada = {
  farm_id: 'farm-1',
  supplement_id: 'supp-1',
  batch_name: 'Batida 7',
  batch_date: '2026-11-17',
  total_cost: 100,
  bags_produced: 4,
  bag_weight_kg: 25,
  notes: null,
  created_by: 'test-user-id',
  ingredients: [{ ingredient_id: 'ing-1', quantity_used: 100, unit_cost_at_time: 1000 }],
};

async function enfileirarOffline() {
  mockSupabase.rpc.mockRejectedValueOnce(new Error('Failed to fetch'));
  const r = await batchSync.createBatch(entrada);
  expect(r.status).toBe('pending');
}

describe('batchSync — conflitos', () => {
  beforeEach(() => {
    resetIdbStore();
    store.delete('pending_batches_queue');
    store.delete('batch_conflicts_queue');
  });

  it('ESTOQUE_INSUFICIENTE na sincronização vira conflito com o motivo do servidor', async () => {
    await enfileirarOffline();
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'ESTOQUE_INSUFICIENTE', message: 'Estoque insuficiente de Milho (faltam 40 kg).' },
      error: null,
    });

    const r = await batchSync.syncPendingBatches();

    expect(r).toEqual({ synced: 0, failed: 1 });
    expect(await batchSync.getPendingCount()).toBe(0);
    const conflitos = await batchSync.listarConflitos();
    expect(conflitos).toHaveLength(1);
    expect(conflitos[0].codigo).toBe('ESTOQUE_INSUFICIENTE');
    expect(conflitos[0].motivo).toContain('Estoque insuficiente de Milho');
    expect(conflitos[0].data.batch_name).toBe('Batida 7');
  });

  it('esgotar as tentativas também vira conflito (não é descartado)', async () => {
    await enfileirarOffline();
    const fila = await batchSync.listPending();
    store.set('pending_batches_queue', [{ ...fila[0], retryCount: 5, syncError: 'timeout' }]);

    await batchSync.syncPendingBatches();

    const conflitos = await batchSync.listarConflitos();
    expect(conflitos).toHaveLength(1);
    expect(conflitos[0].motivo).toContain('timeout');
  });

  it('item em espera (backoff) continua na fila', async () => {
    await enfileirarOffline();
    const fila = await batchSync.listPending();
    store.set('pending_batches_queue', [{ ...fila[0], retryCount: 1, lastAttempt: new Date().toISOString() }]);

    await batchSync.syncPendingBatches();

    expect(await batchSync.getPendingCount()).toBe(1);
    expect(await batchSync.listarConflitos()).toHaveLength(0);
  });

  it('descartar remove o conflito; reenviar devolve à fila e sincroniza com a mesma chave', async () => {
    await enfileirarOffline();
    const idOriginal = (await batchSync.listPending())[0].id;
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'ESTOQUE_INSUFICIENTE', message: 'sem estoque' }, error: null });
    await batchSync.syncPendingBatches();

    mockSupabase.rpc.mockResolvedValue({ data: { success: true, batch_id: 'b-1' }, error: null });
    const r = await batchSync.reenviarConflito(idOriginal);
    expect(r.synced).toBe(1);
    expect(await batchSync.listarConflitos()).toHaveLength(0);
    const ultimaChamada = mockSupabase.rpc.mock.calls.at(-1);
    expect(ultimaChamada[1].p_dados.idempotency_key).toBe(idOriginal);

    await enfileirarOffline();
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'DADOS_INVALIDOS', message: 'inválido' }, error: null });
    await batchSync.syncPendingBatches();
    const [c] = await batchSync.listarConflitos();
    await batchSync.descartarConflito(c.id);
    expect(await batchSync.listarConflitos()).toHaveLength(0);
  });

  it('online: recusa do servidor devolve a mensagem real e não enfileira', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'PERMISSAO_NEGADA', message: 'Você não pode registrar batidas para outra fazenda.' },
      error: null,
    });
    const r = await batchSync.createBatch(entrada);
    expect(r.status).toBe('failed');
    expect(r.code).toBe('PERMISSAO_NEGADA');
    expect(r.message).toBe('Você não pode registrar batidas para outra fazenda.');
    expect(await batchSync.getPendingCount()).toBe(0);
  });

  it('envia farm_id, created_by e quantidades > 0', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, batch_id: 'b-2' }, error: null });
    await batchSync.createBatch(entrada);
    const [, params] = mockSupabase.rpc.mock.calls[0];
    expect(params.p_dados.farm_id).toBe('farm-1');
    expect(params.p_dados.created_by).toBe('test-user-id');

    const zero = await batchSync.createBatch({
      ...entrada,
      ingredients: [{ ingredient_id: 'ing-1', quantity_used: 0, unit_cost_at_time: 1 }],
    });
    expect(zero.status).toBe('failed');
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
  });
});
