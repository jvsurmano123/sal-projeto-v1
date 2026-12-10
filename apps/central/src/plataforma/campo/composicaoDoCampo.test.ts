import { describe, expect, it } from 'vitest';
import { avaliarDepois } from './composicaoDoCampo.ts';

describe('composicaoDoCampo · registrarAparelho não estoura síncrono', () => {
  it('exceção do localStorage vira rejeição, não erro síncrono', async () => {
    let promessa: Promise<string> | undefined;
    expect(() => {
      promessa = avaliarDepois(() => {
        throw new Error('armazenamento bloqueado');
      });
    }).not.toThrow();
    await expect(promessa).rejects.toThrow('armazenamento bloqueado');
  });

  it('com armazenamento bom, avalia e devolve o valor', async () => {
    const lido = await avaliarDepois(() => Promise.resolve(['aparelho', 'segredo'] as const));
    expect(lido).toEqual(['aparelho', 'segredo']);
  });
});
