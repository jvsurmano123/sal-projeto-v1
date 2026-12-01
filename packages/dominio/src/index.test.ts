import { describe, expect, it } from 'vitest';
import * as dominio from '.';

describe('ADR 0010 · ENG-037 · API pública do domínio compartilhado', () => {
  it('expõe as construtoras, o Resultado e as funções do dia da fazenda', () => {
    expect(Object.keys(dominio).sort()).toEqual([
      'ErroInterno',
      'contarDiasEntre',
      'criarDiaDaFazenda',
      'criarFuso',
      'ehDepoisDe',
      'falha',
      'paraDiaDaFazenda',
      'paraIdDeEvento',
      'paraInstante',
      'sucesso',
    ]);
  });

  it('marcar não sai no index.ts: só as construtoras do domínio marcam um valor', () => {
    expect(Object.keys(dominio)).not.toContain('marcar');
  });
});
