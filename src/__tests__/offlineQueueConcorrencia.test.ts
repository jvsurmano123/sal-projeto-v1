/**
 * Fila offline genérica: nada se perde com processadores rodando ao mesmo tempo.
 *
 * Antes, cada `processQueue` lia um retrato da fila, esperava a rede e regravava
 * `[...outros, ...falhas]` desse retrato — apagando o que outro processador ou
 * um `addToQueue` tinha feito nesse meio-tempo.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { resetIdbStore } from './setup';
import { addToQueue, getQueue, processQueue, type QueuedOperation } from '@/lib/offlineQueue';

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('offlineQueue — concorrência', () => {
  beforeEach(() => {
    resetIdbStore();
    localStorage.clear();
  });

  it('dois processadores em paralelo + inclusão durante o processamento: nenhuma operação some', async () => {
    await addToQueue('lot', 'upsert', { id: 'l1' });
    await addToQueue('lot', 'upsert', { id: 'l2' });
    await addToQueue('supplement', 'upsert', { id: 's1' });
    await addToQueue('birth', 'upsert', { id: 'b1' }); // sem processador neste teste

    const enviados: string[] = [];
    const processar = (falharId?: string) => async (op: QueuedOperation) => {
      await esperar(5);
      enviados.push(op.payload.id as string);
      return op.payload.id !== falharId;
    };

    const lotes = processQueue(processar('l2'), 'lot');
    const suplementos = processQueue(processar(), 'supplement');
    // Chega uma operação nova enquanto as duas filas estão sendo processadas.
    await esperar(2);
    await addToQueue('supplement', 'upsert', { id: 's2' });

    const [rLotes, rSup] = await Promise.all([lotes, suplementos]);

    expect(rLotes).toEqual({ synced: 1, failed: 1, total: 2 });
    expect(rSup.synced).toBeGreaterThanOrEqual(1);

    const restante = (await getQueue()).map((op) => op.payload.id).sort();
    // l2 falhou e continua; b1 não foi processado; s2 entrou durante o processamento.
    // s2 pode ter sido processado (se entrou antes do retrato de "supplement") ou não.
    expect(restante).toContain('l2');
    expect(restante).toContain('b1');
    expect(restante).not.toContain('l1');
    expect(restante).not.toContain('s1');
    if (!enviados.includes('s2')) expect(restante).toContain('s2');

    // Ninguém foi enviado duas vezes.
    expect(new Set(enviados).size).toBe(enviados.length);
  });

  it('falha incrementa retryCount só da operação certa, na fila atual', async () => {
    await addToQueue('lot', 'upsert', { id: 'l1' });
    const processamento = processQueue(async () => {
      await esperar(5);
      return false;
    }, 'lot');
    // Entra depois do início do processamento (já com l1 "na rede").
    await esperar(2);
    await addToQueue('lot', 'upsert', { id: 'l9' });
    await processamento;

    const fila = await getQueue();
    expect(fila.find((op) => op.payload.id === 'l1')?.retryCount).toBe(1);
    expect(fila.find((op) => op.payload.id === 'l9')?.retryCount).toBe(0);
  });

  it('chamadas simultâneas da mesma entidade não enviam a mesma operação duas vezes', async () => {
    await addToQueue('lot', 'upsert', { id: 'l1' });
    await addToQueue('lot', 'upsert', { id: 'l2' });
    const enviados: string[] = [];
    const fn = async (op: QueuedOperation) => {
      await esperar(3);
      enviados.push(op.payload.id as string);
      return true;
    };
    await Promise.all([processQueue(fn, 'lot'), processQueue(fn, 'lot'), processQueue(fn, 'lot')]);
    expect(enviados.sort()).toEqual(['l1', 'l2']);
    expect(await getQueue()).toHaveLength(0);
  });

  it('descarta operações legadas de equipe/configurações (sem processador)', async () => {
    localStorage.setItem(
      'hermes_offline_queue',
      JSON.stringify([
        { id: 'a', entity: 'user', action: 'upsert', payload: {}, createdAt: '', retryCount: 0 },
        { id: 'b', entity: 'setting', action: 'upsert', payload: {}, createdAt: '', retryCount: 0 },
        { id: 'c', entity: 'lot', action: 'upsert', payload: { id: 'l1' }, createdAt: '', retryCount: 0 },
      ]),
    );
    const fila = await getQueue();
    expect(fila.map((op) => op.id)).toEqual(['c']);
  });
});
