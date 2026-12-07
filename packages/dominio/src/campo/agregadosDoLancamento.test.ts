import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { agregadosDoLancamento } from './agregadosDoLancamento.ts';
import type { FatoDoCampo } from './lancamento.ts';

const pacote = pacoteDoCampoDeTeste();

const agregados = (fato: FatoDoCampo) => agregadosDoLancamento(pacote, fato);

describe('D-206 · cada fato do campo informa os agregados que disputa', () => {
  it('a batida leva o suplemento e os ingredientes da fórmula, mais os extras', () => {
    expect(
      agregados({
        tipo: 'batida',
        payload: {
          suplementoId: I.mineral,
          formulaVersaoId: I.formulaV2,
          sacos: 1,
          extras: [{ insumoId: I.vermifugo, quilos: 1 }],
          observacao: null,
        },
      }),
    ).toEqual([`insumo:${I.nucleo}`, `insumo:${I.sal}`, `insumo:${I.vermifugo}`, `suplemento:${I.mineral}`]);
  });

  it('a batida de uma fórmula que o aparelho não conhece leva só o suplemento e os extras', () => {
    expect(
      agregados({
        tipo: 'batida',
        payload: {
          suplementoId: I.mineral,
          formulaVersaoId: 'formula-desconhecida',
          sacos: 1,
          extras: [],
          observacao: null,
        },
      }),
    ).toEqual([`suplemento:${I.mineral}`]);
  });

  it('a transferência leva a origem e os destinos, sem repetir pasto', () => {
    expect(
      agregados({
        tipo: 'transferencia',
        payload: {
          loteId: I.loteGarrotes,
          destinos: [
            { pastoId: I.pastoIpe, juntarComLoteId: null, novoNome: 'Novo', linhas: [] },
            { pastoId: I.pastoSul, juntarComLoteId: I.loteSul, novoNome: null, linhas: [] },
          ],
        },
      }),
    ).toEqual([
      `lote:${I.loteGarrotes}`,
      `lote:${I.loteSul}`,
      `pasto:${I.pastoBuriti}`,
      `pasto:${I.pastoIpe}`,
      `pasto:${I.pastoSul}`,
    ]);
  });

  it('a transferência de um lote fora do pacote não inventa a origem', () => {
    expect(
      agregados({
        tipo: 'transferencia',
        payload: {
          loteId: 'lote-desconhecido',
          destinos: [
            { pastoId: I.pastoIpe, juntarComLoteId: null, novoNome: 'Novo', linhas: [] },
            { pastoId: I.pastoSul, juntarComLoteId: I.loteSul, novoNome: null, linhas: [] },
          ],
        },
      }),
    ).toEqual([`lote:${I.loteSul}`, 'lote:lote-desconhecido', `pasto:${I.pastoIpe}`, `pasto:${I.pastoSul}`]);
  });

  it('o sanitário em gramas leva o produto; o item ausente ou em outra unidade não leva insumo', () => {
    expect(
      agregados({
        tipo: 'aplicacao_sanitaria',
        payload: { itemId: I.itemVermifugo, loteId: I.loteGarrotes, cabecas: 1 },
      }),
    ).toEqual([`insumo:${I.vermifugo}`, `lote:${I.loteGarrotes}`]);
    expect(
      agregados({
        tipo: 'aplicacao_sanitaria',
        payload: { itemId: 'item-desconhecido', loteId: I.loteGarrotes, cabecas: 1 },
      }),
    ).toEqual([`lote:${I.loteGarrotes}`]);
    const calendarioSanitario = pacote.calendarioSanitario.map((item) => ({ ...item, unidade: 'ml' }));
    expect(
      agregadosDoLancamento(pacoteDoCampoDeTeste({ calendarioSanitario }), {
        tipo: 'aplicacao_sanitaria',
        payload: { itemId: I.itemVermifugo, loteId: I.loteGarrotes, cabecas: 1 },
      }),
    ).toEqual([`lote:${I.loteGarrotes}`]);
  });

  it('o trato leva o pasto e o insumo da operação conhecida', () => {
    expect(
      agregados({
        tipo: 'trato_executado',
        payload: { operacaoId: I.operacao, pastoId: I.pastoIpe, areaFeitaHa: 1, quantidadeKg: 1 },
      }),
    ).toEqual([`insumo:${I.sal}`, `pasto:${I.pastoIpe}`]);
    expect(
      agregados({
        tipo: 'trato_executado',
        payload: { operacaoId: 'operacao-desconhecida', pastoId: I.pastoIpe, areaFeitaHa: 1, quantidadeKg: 1 },
      }),
    ).toEqual([`pasto:${I.pastoIpe}`]);
  });

  it('desmama, compra e os fatos de lote ou pasto levam o agregado do cadastro', () => {
    expect(
      agregados({
        tipo: 'desmama',
        payload: { loteId: I.loteGarrotes, loteDestinoId: null, linhas: [] },
      }),
    ).toEqual([`lote:${I.loteGarrotes}`]);
    expect(
      agregados({
        tipo: 'desmama',
        payload: { loteId: I.loteGarrotes, loteDestinoId: I.loteSul, linhas: [] },
      }),
    ).toEqual([`lote:${I.loteGarrotes}`, `lote:${I.loteSul}`]);
    expect(
      agregados({
        tipo: 'compra',
        payload: { loteId: null, novoNome: null, pastoId: I.pastoIpe, linhas: [], gta: null },
      }),
    ).toEqual([`pasto:${I.pastoIpe}`]);
    expect(
      agregados({
        tipo: 'compra',
        payload: { loteId: I.loteSul, novoNome: null, pastoId: I.pastoIpe, linhas: [], gta: null },
      }),
    ).toEqual([`lote:${I.loteSul}`, `pasto:${I.pastoIpe}`]);
    expect(agregados({ tipo: 'pesagem', payload: { loteId: I.loteGarrotes, linhas: [] } })).toEqual([
      `lote:${I.loteGarrotes}`,
    ]);
    expect(
      agregados({
        tipo: 'avaliacao_pasto',
        payload: {
          pastoId: I.pastoIpe,
          condicao: 'boa',
          alturaCm: null,
          infestacao: 0,
          soloExpostoPct: null,
          invasoras: null,
          perfilInvasoras: null,
          cupins: 'nenhum',
          erosao: 'nenhuma',
          cerca: 'boa',
          cocho: 'bom',
          aguada: 'boa',
          agricultura: null,
          observacao: null,
        },
      }),
    ).toEqual([`pasto:${I.pastoIpe}`]);
  });

  it('a baixa de estoque leva cada insumo e a ação leva o próprio id', () => {
    expect(
      agregados({
        tipo: 'estoque_baixa',
        payload: {
          itens: [
            { insumoId: I.sal, quilos: 1 },
            { insumoId: I.nucleo, quilos: 1 },
          ],
          motivo: 'x',
        },
      }),
    ).toEqual([`insumo:${I.nucleo}`, `insumo:${I.sal}`]);
    expect(agregados({ tipo: 'acao_feita', payload: { acaoId: I.acao, observacao: null } })).toEqual([
      `acao:${I.acao}`,
    ]);
  });
});
