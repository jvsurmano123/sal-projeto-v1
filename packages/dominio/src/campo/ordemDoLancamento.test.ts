import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, lancamentoDeTeste } from '../testes/index.ts';
import { idDerivado } from './apoio.ts';
import type { FatoDoCampo } from './lancamento.ts';
import { motivoParaEsperar, precisaVirDepois, semParados } from './ordemDoLancamento.ts';

const LOCAL = { latitude: -20, longitude: -47, precisaoEmMetros: 5 };
const EM = '2026-12-03T12:00:00.000Z';

const entrada: FatoDoCampo = {
  tipo: 'estoque_entrada',
  payload: { insumoId: I.nucleo, embalagemId: null, embalagens: 10, observacao: null },
};
const baixa: FatoDoCampo = {
  tipo: 'estoque_baixa',
  payload: { itens: [{ insumoId: I.nucleo, quilos: 5 }], motivo: 'Uso' },
};
const batida: FatoDoCampo = {
  tipo: 'batida',
  payload: { suplementoId: I.mineral, formulaVersaoId: 'f', sacos: 5, extras: [], observacao: null },
};

function distribuicao(corrigeLancamentoId?: string): FatoDoCampo {
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId: I.cochoBuriti,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos: 1,
      instrucaoSacos: null,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      ...(corrigeLancamentoId === undefined ? {} : { corrigeLancamentoId }),
    },
  };
}

const venda: FatoDoCampo = {
  tipo: 'venda',
  payload: { loteId: I.loteGarrotes, linhas: [], pesoVivoKg: null, gta: null },
};
const visita: FatoDoCampo = {
  tipo: 'visita_aberta',
  payload: { visitaId: 'v1', objetivo: 'Rotina', hora: '08:00', local: LOCAL, em: EM },
};
const anotacao: FatoDoCampo = { tipo: 'observacao', payload: { visitaId: 'v1', texto: 'ok', em: EM } };
const gerada: FatoDoCampo = {
  tipo: 'acao_gerada',
  payload: {
    visitaId: 'v1',
    acaoId: 'a1',
    itemId: 'i1',
    titulo: 'Consertar',
    detalhe: null,
    area: 'gestao',
    prioridade: 'alta',
    prazo: '2026-12-10',
    responsavelId: 'p1',
    em: EM,
  },
};
const validada: FatoDoCampo = { tipo: 'acao_validada', payload: { acaoId: 'a1', visitaId: null, em: EM } };
const reaberta: FatoDoCampo = {
  tipo: 'acao_reaberta',
  payload: { acaoId: 'a1', visitaId: 'v1', motivo: 'Faltou', em: EM },
};
const outraValidada: FatoDoCampo = { ...validada, payload: { ...validada.payload, acaoId: 'a2' } };

describe('SAA-263 · quem precisa vir depois do lançamento que ainda não entrou', () => {
  it.each([
    { caso: 'a distribuição espera a batida do produto', anterior: batida, seguinte: distribuicao(), espera: true },
    { caso: 'a baixa espera a entrada do insumo', anterior: entrada, seguinte: baixa, espera: true },
    { caso: 'a venda do lote espera a distribuição', anterior: distribuicao(), seguinte: venda, espera: true },
    { caso: 'a distribuição espera a venda do lote', anterior: venda, seguinte: distribuicao(), espera: true },
    { caso: 'a anotação espera a abertura da visita', anterior: visita, seguinte: anotacao, espera: true },
    { caso: 'a validação espera a ação nascer', anterior: gerada, seguinte: validada, espera: true },
    { caso: 'a reabertura espera a validação', anterior: validada, seguinte: reaberta, espera: true },
    { caso: 'a decisão da visita espera a abertura', anterior: visita, seguinte: reaberta, espera: true },
    { caso: 'a validação de outra ação não espera', anterior: validada, seguinte: outraValidada, espera: false },
    { caso: 'uma distribuição não espera a outra', anterior: distribuicao(), seguinte: distribuicao(), espera: false },
    { caso: 'a batida não espera a distribuição', anterior: distribuicao(), seguinte: batida, espera: false },
    { caso: 'a entrada não espera a baixa', anterior: baixa, seguinte: entrada, espera: false },
    { caso: 'estoque e lote não esperam um pelo outro', anterior: entrada, seguinte: venda, espera: false },
  ])('$caso', ({ anterior, seguinte, espera }) => {
    expect(precisaVirDepois(lancamentoDeTeste(seguinte), lancamentoDeTeste(anterior))).toBe(espera);
  });

  it('a batida espera a entrada do insumo da fórmula, que só o aparelho conhecia', () => {
    const comFormula = lancamentoDeTeste(batida, { versoesConhecidas: { [`insumo:${I.nucleo}`]: 1 } });
    expect(precisaVirDepois(comFormula, lancamentoDeTeste(entrada))).toBe(true);
  });

  it.each<[string, FatoDoCampo, number]>([
    [
      'a desmama',
      { tipo: 'desmama', payload: { loteId: I.loteVacas, loteDestinoId: null, novoNome: 'Novo', linhas: [] } },
      1,
    ],
    [
      'o segundo destino da transferência',
      {
        tipo: 'transferencia',
        payload: {
          loteId: I.loteVacas,
          destinos: [1, 2].map(() => ({ pastoId: I.pastoSul, juntarComLoteId: null, novoNome: 'N', linhas: [] })),
        },
      },
      200,
    ],
  ])('espera o lote que nasce com %s', (_, fato, posicao) => {
    const criador = lancamentoDeTeste(fato);
    const noLoteNovo = lancamentoDeTeste({
      ...venda,
      payload: { ...venda.payload, loteId: idDerivado(criador.id, posicao) },
    });
    expect(precisaVirDepois(noLoteNovo, criador)).toBe(true);
  });

  it('o recusado só segura quem o cita; o que está em espera segura também quem usa o que ele muda', () => {
    const anterior = lancamentoDeTeste(batida);
    const seguinte = lancamentoDeTeste(distribuicao());
    const correcao = lancamentoDeTeste(distribuicao(anterior.id));
    const recusado = semParados();
    recusado.recusados.set(anterior.id, anterior);
    const emEspera = semParados();
    emEspera.emEspera.set(anterior.id, anterior);
    expect([seguinte, correcao].map((item) => motivoParaEsperar(item, recusado))).toEqual([null, 'recusados']);
    expect([seguinte, correcao].map((item) => motivoParaEsperar(item, emEspera))).toEqual(['emEspera', 'emEspera']);
  });
});
