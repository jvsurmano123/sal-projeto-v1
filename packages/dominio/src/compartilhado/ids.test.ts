import { describe, expect, it } from 'vitest';
import { paraIdDeEvento } from './ids.ts';

describe('ENG-020 · ADR 0007 · id do evento em uuid v7', () => {
  it('aceita um uuid v7 e devolve o mesmo texto', () => {
    expect(paraIdDeEvento('0193a5b2-7c4e-7a10-9b3c-1d2e3f405162')).toEqual({
      ok: true,
      valor: '0193a5b2-7c4e-7a10-9b3c-1d2e3f405162',
    });
  });

  it('guarda o uuid v7 em minúsculas, como o Postgres devolve', () => {
    expect(paraIdDeEvento('0193A5B2-7C4E-7A10-9B3C-1D2E3F405162')).toEqual({
      ok: true,
      valor: '0193a5b2-7c4e-7a10-9b3c-1d2e3f405162',
    });
  });

  it.each([
    ['uuid v4', '3f2504e0-4f89-41d3-9a0c-0305e82c3301'],
    ['variante fora do padrão RFC', '0193a5b2-7c4e-7a10-cb3c-1d2e3f405162'],
    ['sem hífens', '0193a5b27c4e7a109b3c1d2e3f405162'],
    ['texto vazio', ''],
    ['texto que não é uuid', 'evento-1'],
  ])('recusa %s', (_caso, informado) => {
    expect(paraIdDeEvento(informado)).toEqual({ ok: false, erro: { codigo: 'id_de_evento_invalido', informado } });
  });
});
