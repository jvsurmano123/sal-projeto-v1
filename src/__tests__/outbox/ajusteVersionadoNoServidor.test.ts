/**
 * Issue #34 (propostas 1, 2 e 4): o executor delega a conferência da base e a
 * idempotência à RPC `ajustar_quantidade_lote` (migração 0047), mandando
 * `p_quantidade_base` e `p_idempotency_key` (= id do item). Servidor sem a 0047
 * (PGRST202): cai na conferência antiga feita no aparelho.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockSupabase, resetIdbStore } from '../setup';
import { executoresRebanho } from '@/lib/outbox/executores/rebanho';
import { ErroPermanente } from '@/lib/outbox/erros';
import type { Executor, ItemOutbox } from '@/lib/outbox/tipos';
import { efeitosPendentes as efeitosPendentesDoNucleo } from '@/lib/outbox';

const executor = executoresRebanho.find((e) => e.tipo === 'lote_ajustar_quantidade') as Executor;
const item = (payload: unknown): ItemOutbox => ({
  id: 'item-42', seq: 1, tipo: 'lote_ajustar_quantidade', payload, estado: 'enviando', tentativas: 0, proximaTentativa: 0, criadoEm: 0,
});
const ok = (code = 'QUANTIDADE_AJUSTADA') => ({ data: { success: true, code, message: 'ok' }, error: null });

beforeEach(() => {
  resetIdbStore();
  mockSupabase.rpc.mockReset();
  mockSupabase.from.mockReset();
});

describe('executor com a RPC versionada', () => {
  const payload = { lote_id: 'L1', nova_quantidade: 90, motivo: 'contagem', quantidade_base: 100 };

  it('manda a base e a chave de idempotência (id do item) e NÃO lê a contagem antes', async () => {
    mockSupabase.rpc.mockResolvedValue(ok());
    await executor.executar(payload, item(payload), { tentativa: 1 });
    expect(mockSupabase.rpc).toHaveBeenCalledWith('ajustar_quantidade_lote', {
      p_lot_id: 'L1', p_nova_quantidade: 90, p_motivo: 'contagem', p_quantidade_base: 100, p_idempotency_key: 'item-42',
    });
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it('desconta do que foi lido o efeito de item falho anterior que estava na base', async () => {
    mockSupabase.rpc.mockResolvedValue(ok());
    const p = { ...payload, quantidade_base: 95, itens_na_base: ['morte-1'] };
    const ctx = { tentativa: 1, efeitosDeFalhosAnteriores: async () => [{ tipo: 'animais_lote' as const, loteId: 'L1', delta: -5, itemId: 'morte-1' }] };
    await executor.executar(p, item(p), ctx);
    expect(mockSupabase.rpc.mock.calls[0][1]).toMatchObject({ p_quantidade_base: 100 });
  });

  it('item sem base (antigo): não manda p_quantidade_base', async () => {
    mockSupabase.rpc.mockResolvedValue(ok());
    const p = { lote_id: 'L1', nova_quantidade: 90, motivo: 'contagem' };
    await executor.executar(p, item(p), { tentativa: 1 });
    expect(mockSupabase.rpc.mock.calls[0][1]).not.toHaveProperty('p_quantidade_base');
  });

  it('IDEMPOTENT (reenvio): sucesso, sem erro', async () => {
    mockSupabase.rpc.mockResolvedValue(ok('IDEMPOTENT'));
    await expect(executor.executar(payload, item(payload), { tentativa: 1 })).resolves.toBeUndefined();
  });

  it('CONFLITO_QUANTIDADE do servidor: erro permanente com a mensagem clara', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'CONFLITO_QUANTIDADE', message: 'O lote mudou desde que você abriu o formulário; revise a contagem.' },
      error: null,
    });
    const erro = await executor.executar(payload, item(payload), { tentativa: 1 }).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.codigo).toBe('CONFLITO_QUANTIDADE');
    expect(erro.message).toMatch(/lote mudou/i);
  });

  it('servidor ainda sem a 0047 (PGRST202): usa a conferência antiga no aparelho, sem os parâmetros novos', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { animal_count: 100 }, error: null });
    mockSupabase.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle }) }) });
    mockSupabase.rpc
      .mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' }, status: 404 })
      .mockResolvedValueOnce(ok());
    await executor.executar(payload, item(payload), { tentativa: 1 });
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(2);
    expect(mockSupabase.rpc.mock.calls[1][1]).toEqual({ p_lot_id: 'L1', p_nova_quantidade: 90, p_motivo: 'contagem' });
  });

  it('servidor sem a 0047 e base diferente: conflito detectado no aparelho, sem chamar a RPC antiga', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { animal_count: 95 }, error: null });
    mockSupabase.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle }) }) });
    mockSupabase.rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'x' }, status: 404 });
    const erro = await executor.executar(payload, item(payload), { tentativa: 1 }).catch((e) => e);
    expect(erro.codigo).toBe('CONFLITO_QUANTIDADE');
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
  });
});

describe('API da outbox', () => {
  it('efeitosPendentes aceita incluirBloqueados (guarda do ajuste enxerga itens bloqueados)', async () => {
    await expect(efeitosPendentesDoNucleo({ incluirBloqueados: true })).resolves.toBeDefined();
  });
});
