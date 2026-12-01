import { describe, expect, it } from 'vitest';
import * as dominio from '.';

describe('ADR 0010 · ENG-037 · API pública do domínio compartilhado', () => {
  it('expõe as construtoras, o Resultado, as funções do dia da fazenda e os objetos de valor do núcleo', () => {
    expect(Object.keys(dominio).sort()).toEqual([
      'ErroInterno',
      'arrobasDePesoVivo',
      'contarDiasEntre',
      'criarCabecas',
      'criarDiaDaFazenda',
      'criarDias',
      'criarEpoca',
      'criarFracao',
      'criarFuso',
      'criarHectares',
      'criarKgMsPorHa',
      'criarKgPvPorHa',
      'criarPesoMedio',
      'criarUaPorHectare',
      'ehDepoisDe',
      'falha',
      'origemDaConta',
      'paraDiaDaFazenda',
      'paraIdDeEvento',
      'paraInstante',
      'paraUaPorHectare',
      'sucesso',
    ]);
  });

  it('marcar não sai no index.ts: só as construtoras do domínio marcam um valor', () => {
    expect(Object.keys(dominio)).not.toContain('marcar');
  });
});
