import { describe, it, expect, beforeEach } from 'vitest';
import { set as gravarIdb, clear as limparIdb } from 'idb-keyval';
import { podeAtualizar } from '../lib/podeAtualizar';

describe('podeAtualizar', () => {
  beforeEach(async () => {
    await limparIdb();
    localStorage.clear();
  });

  it('true sem nada nas filas', async () => {
    expect(await podeAtualizar()).toBe(true);
  });

  it('false com registro na fila do IndexedDB', async () => {
    await gravarIdb('pending_distributions_queue', [{ id: 'x' }]);
    expect(await podeAtualizar()).toBe(false);
  });

  it('falhas recusadas pelo servidor não travam a atualização', async () => {
    await gravarIdb('pending_distributions_falhas', [{ id: 'y' }]);
    expect(await podeAtualizar()).toBe(true);
  });
});
