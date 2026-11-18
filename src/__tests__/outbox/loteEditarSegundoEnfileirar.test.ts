/**
 * Issue #44: se o 2º `enfileirar` (o ajuste de quantidade) falhar depois de o 1º
 * (a edição) já ter sido gravado, o usuário precisa saber que SÓ o ajuste não foi
 * salvo (a edição está na fila), em vez de uma mensagem genérica.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const enfileirar = vi.fn();
vi.mock('@/lib/outbox', async (importar) => ({
  ...(await importar<typeof import('@/lib/outbox')>()),
  enfileirar: (...a: unknown[]) => enfileirar(...a),
  efeitosPendentes: async () => [], // sem pendência no lote: o ajuste pode seguir
}));

import { herdService, LoteRecusadoError } from '@/features/herd/services/herdService';

describe('herdService.update: falha no 2º enfileirar', () => {
  beforeEach(() => enfileirar.mockReset());

  it('avisa que a edição foi salva e só o ajuste não', async () => {
    enfileirar.mockResolvedValueOnce({ id: 'ed-1' }).mockRejectedValueOnce(new Error('sem espaço'));
    const erro = await herdService
      .update('f1', 'lote-1', { name: 'Novo' } as never, { ajuste: { nova_quantidade: 3, motivo: 'contagem' } })
      .catch((e) => e);
    expect(erro).toBeInstanceOf(LoteRecusadoError);
    expect(erro.code).toBe('AJUSTE_NAO_SALVO');
    expect(erro.message).toMatch(/alteração do lote foi salva/i);
    expect(erro.message).toMatch(/quantidade não/i);
    expect(enfileirar).toHaveBeenCalledTimes(2);
  });

  it('falha no 1º enfileirar propaga o erro original (nada foi salvo)', async () => {
    enfileirar.mockRejectedValueOnce(new Error('sem espaço'));
    await expect(
      herdService.update('f1', 'lote-1', { name: 'Novo' } as never, { ajuste: { nova_quantidade: 3, motivo: 'c' } }),
    ).rejects.toThrow('sem espaço');
    expect(enfileirar).toHaveBeenCalledTimes(1);
  });
});
