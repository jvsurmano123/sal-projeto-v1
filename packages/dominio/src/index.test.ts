import { describe, expect, it } from 'vitest';
import * as dominio from '.';

describe('ADR 0010 · ENG-037 · API pública do domínio compartilhado', () => {
  it('expõe as construtoras, o Resultado, as funções do dia da fazenda, os objetos de valor, os padrões de manejo, as contas de rebanho e a capacidade de suporte do núcleo', () => {
    expect(Object.keys(dominio).sort()).toEqual([
      'ErroInterno',
      'VERSAO_REGRA_DA_CAPACIDADE_DE_SUPORTE',
      'areaEfetiva',
      'arrobasDePesoVivo',
      'avaliarTamanhoDoLote',
      'balancoDeForragemDoAno',
      'capacidadeDeSuporteDaFazenda',
      'capacidadeDeSuporteDoPasto',
      'classeDoLote',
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
      'criarTabelaDeUaDeReferencia',
      'criarTamanhoMaximoDeLote',
      'criarUaPorHectare',
      'decidirAcessoACentral',
      'ehDepoisDe',
      'ehPapelNaEquipeMaxima',
      'falha',
      'origemDaConta',
      'paraDiaDaFazenda',
      'paraIdDeEvento',
      'paraInstante',
      'paraUaPorHectare',
      'parametrosDeManejoDaFazenda',
      'parametrosEfetivosDoPasto',
      'percentualDeLotesAdequados',
      'pesoMedioPonderado',
      'producaoEfetiva',
      'sucesso',
      'suporteNaEpoca',
      'uaDoLote',
      'validarCurvaDeGanho',
    ]);
  });

  it('marcar não sai no index.ts: só as construtoras do domínio marcam um valor', () => {
    expect(Object.keys(dominio)).not.toContain('marcar');
  });
});
