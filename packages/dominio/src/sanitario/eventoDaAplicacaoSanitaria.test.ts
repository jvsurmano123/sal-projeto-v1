import { describe, expect, it } from 'vitest';
import { cabecasDeTeste, diaDeTeste, fusoDeTeste, idDeEventoDeTeste, instanteDeTeste } from '../testes/index.ts';
import type { AplicacaoRegistrada } from './aplicacoesDoMes.ts';
import { criarEventoDeAplicacaoSanitaria } from './eventoDaAplicacaoSanitaria.ts';

function baixaDe48(dia: string): AplicacaoRegistrada {
  return {
    aplicacao: {
      itemId: 'item-vacina-x',
      loteId: 'lote-vacas',
      dia: diaDeTeste(dia),
      produtoId: 'vacina-x',
      cabecas: cabecasDeTeste(48),
    },
    baixaDeEstoque: { insumoId: 'vacina-x', quantidade: 96, destino: 'sanitario', dia: diaDeTeste(dia) },
  };
}

function dadosDoEvento(dia: string) {
  return {
    id: idDeEventoDeTeste(1),
    agora: instanteDeTeste('2026-12-02T01:30:00Z'),
    fusoDaFazenda: fusoDeTeste('America/Cuiaba'),
    fazendaId: 'fazenda-boa-vista',
    versaoDoLote: 4,
    registrada: baixaDe48(dia),
  };
}

describe('D-134 · D-354 · criarEventoDeAplicacaoSanitaria: o evento do livro com a baixa no dia da fazenda', () => {
  it('monta o evento aplicacao_sanitaria payload v1 com lote, item, produto, cabeças e a quantidade que sai do estoque', () => {
    expect(criarEventoDeAplicacaoSanitaria(dadosDoEvento('2026-12-01'))).toEqual({
      ok: true,
      valor: {
        id: idDeEventoDeTeste(1),
        tipo: 'aplicacao_sanitaria',
        payloadVersao: 1,
        regraVersao: 1,
        fazendaId: 'fazenda-boa-vista',
        diaFato: '2026-12-01',
        registradoEm: instanteDeTeste('2026-12-02T01:30:00Z'),
        versoesConhecidas: { lote: { 'lote-vacas': 4 } },
        payload: {
          itemId: 'item-vacina-x',
          loteId: 'lote-vacas',
          produtoId: 'vacina-x',
          cabecas: 48,
          quantidadeDoProduto: 96,
        },
      },
    });
  });

  it('D-730 · às 21h30 em Cuiabá ainda é dia 01, então a baixa no dia 02 está no futuro', () => {
    expect(criarEventoDeAplicacaoSanitaria(dadosDoEvento('2026-12-02'))).toEqual({
      ok: false,
      erro: { codigo: 'dia_no_futuro', diaFato: '2026-12-02' },
    });
  });
});
