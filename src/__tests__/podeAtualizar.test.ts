import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ResumoPendencias } from '@/lib/outbox';

const { contarPendencias } = vi.hoisted(() => ({
  contarPendencias: vi.fn<() => Promise<ResumoPendencias>>(),
}));
vi.mock('@/lib/outbox', () => ({ contarPendencias }));

import { podeAtualizar } from '../lib/podeAtualizar';

const resumo = (aguardando: number, comProblema: number): ResumoPendencias => ({
  aguardando,
  comProblema,
  total: aguardando + comProblema,
  bloqueados: 0,
});

describe('podeAtualizar', () => {
  beforeEach(() => {
    contarPendencias.mockReset();
  });

  it('true sem nada aguardando envio', async () => {
    contarPendencias.mockResolvedValue(resumo(0, 0));
    expect(await podeAtualizar()).toBe(true);
  });

  it('false com lançamento aguardando envio na outbox', async () => {
    contarPendencias.mockResolvedValue(resumo(1, 0));
    expect(await podeAtualizar()).toBe(false);
  });

  it('itens com problema (recusados pelo servidor) não travam a atualização', async () => {
    contarPendencias.mockResolvedValue(resumo(0, 3));
    expect(await podeAtualizar()).toBe(true);
  });

  it('não deu para contar: na dúvida, não atualiza', async () => {
    contarPendencias.mockImplementation(() => Promise.reject(new Error('IndexedDB indisponível')));
    expect(await podeAtualizar()).toBe(false);
  });
});
