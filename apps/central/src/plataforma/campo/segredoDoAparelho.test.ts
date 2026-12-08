import { describe, expect, it } from 'vitest';
import { segredoDoAparelho } from './segredoDoAparelho.ts';

describe('D-987 · o aparelho guarda um segredo de 32 bytes em base64url', () => {
  function armazenamento() {
    const valores = new Map<string, string>();
    return {
      getItem: (chave: string) => valores.get(chave) ?? null,
      setItem: (chave: string, valor: string) => {
        valores.set(chave, valor);
      },
    };
  }

  it('gera 43 caracteres e reusa o mesmo segredo', () => {
    const segredo = segredoDoAparelho(armazenamento());
    const primeiro = segredo();
    expect(primeiro).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(segredo()).toBe(primeiro);
  });

  it('cada armazenamento novo gera outro segredo', () => {
    expect(segredoDoAparelho(armazenamento())()).not.toBe(segredoDoAparelho(armazenamento())());
  });
});
