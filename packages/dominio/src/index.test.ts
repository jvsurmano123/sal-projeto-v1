import { describe, expect, it } from 'vitest';
import * as dominio from '.';

describe('ADR 0010 · ENG-037 · API pública do domínio compartilhado', () => {
  it('expõe as construtoras, o Resultado, as funções do dia da fazenda, os objetos de valor e os padrões de manejo do núcleo', () => {
    expect(Object.keys(dominio).sort()).toEqual([
      'ErroInterno',
      'arrobasDePesoVivo',
      'contarDiasEntre',
      'criarCabecas',
      'criarDiaDaFazenda',
      'criarDias',
      'criarEpoca',
      'criarFaixasDeLotacao',
      'criarFracao',
      'criarFuso',
      'criarHectares',
      'criarKgMsPorHa',
      'criarKgPvPorHa',
      'criarMesDoAno',
      'criarParametrosDaForrageira',
      'criarParametrosDeManejo',
      'criarPesoMedio',
      'criarTamanhoMaximoDeLote',
      'criarUaPorHectare',
      'ehDepoisDe',
      'falha',
      'origemDaConta',
      'paraDiaDaFazenda',
      'paraIdDeEvento',
      'paraInstante',
      'paraUaPorHectare',
      'parametrosDeManejoDaFazenda',
      'parametrosEfetivosDoPasto',
      'sucesso',
      'validarCurvaDeGanho',
    ]);
  });

  it('marcar não sai no index.ts: só as construtoras do domínio marcam um valor', () => {
    expect(Object.keys(dominio)).not.toContain('marcar');
  });
});
