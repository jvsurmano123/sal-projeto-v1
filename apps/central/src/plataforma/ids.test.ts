import { describe, expect, it } from 'vitest';
import { novoUuidV7 } from './ids';

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('ENG-020 · ids gerados no aparelho em uuid v7', () => {
  it('gera uuid v7 com o instante no começo, em ordem de criação', () => {
    const primeiro = novoUuidV7(Date.parse('2026-12-02T15:00:00Z'));
    const segundo = novoUuidV7(Date.parse('2026-12-02T15:00:01Z'));

    expect(primeiro).toMatch(UUID_V7);
    expect(primeiro.slice(0, 13)).toBe('01a23745-0580');
    expect(segundo > primeiro).toBe(true);
  });
});
