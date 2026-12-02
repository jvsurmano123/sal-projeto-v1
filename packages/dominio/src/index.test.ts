import { describe, expect, it } from 'vitest';
import * as dominio from '.';

describe('ADR 0010 · ENG-037 · API pública do domínio compartilhado', () => {
  it('expõe as construtoras, o Resultado, as funções do dia da fazenda, os objetos de valor, os padrões de manejo, as contas de rebanho, a capacidade de suporte e a lotação do núcleo', () => {
    expect(Object.keys(dominio).sort()).toEqual([
      'ErroInterno',
      'VERSAO_REGRA_DA_CAPACIDADE_DE_SUPORTE',
      'VERSAO_REGRA_DA_LOTACAO',
      'areaEfetiva',
      'arrobasDePesoVivo',
      'avaliarTamanhoDoLote',
      'balancoDeForragemDoAno',
      'capacidadeDeSuporteDaFazenda',
      'capacidadeDeSuporteDoPasto',
      'cargaDoPasto',
      'cargaSuporteDaFazenda',
      'classeDoLote',
      'classificarLotacao',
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
      'criarVedacao',
      'decidirAcessoACentral',
      'ehDepoisDe',
      'ehPapelNaEquipeMaxima',
      'estaVedadoNoDia',
      'falha',
      'lotacaoDoPasto',
      'origemDaConta',
      'paraDiaDaFazenda',
      'paraIdDeEvento',
      'paraInstante',
      'paraUaPorHectare',
      'parametrosDeManejoDaFazenda',
      'parametrosEfetivosDoPasto',
      'percentualDeLotesAdequados',
      'percentualDePastosDentroDoSuporte',
      'pesoMedioPonderado',
      'producaoEfetiva',
      'relacaoCargaSuporte',
      'saldoEmCabecas',
      'sucesso',
      'suporteEmCabecas',
      'suporteNaEpoca',
      'uaDoLote',
      'validarCurvaDeGanho',
    ]);
  });

  it('marcar não sai no index.ts: só as construtoras do domínio marcam um valor', () => {
    expect(Object.keys(dominio)).not.toContain('marcar');
  });
});
