import { describe, expect, it } from 'vitest';
import { parametrosDeManejoDeTeste } from '../testes/index.ts';
import { parametrosDeManejoDaFazenda } from './manejoDaFazenda.ts';

const PADRAO_MAXIMA = parametrosDeManejoDeTeste({
  ofertaDeForragemNasAguas: 0.05,
  ofertaDeForragemNaSeca: 0.05,
  consumoDoPesoVivo: 0.025,
  faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
  mesDeInicioDasAguas: 11,
  materiaSecaDaSilagem: 0.33,
  toneladasDeSilagemPorHectare: 40,
});

const JUSTIFICATIVA = 'Fazenda no Pantanal: oferta maior por causa da inundação';

describe('D-916 · D-048 · parametrosDeManejoDaFazenda: OF e consumo ajustáveis por fazenda com justificativa', () => {
  it('sem ajuste devolve o padrão Máxima', () => {
    expect(parametrosDeManejoDaFazenda(PADRAO_MAXIMA)).toEqual({ ok: true, valor: PADRAO_MAXIMA });
  });

  it('ajusta a OF das águas e da seca: só esses campos mudam', () => {
    const ajuste = {
      justificativa: JUSTIFICATIVA,
      valores: { ofertaDeForragemNasAguas: 0.073, ofertaDeForragemNaSeca: 0.063 },
    };

    expect(parametrosDeManejoDaFazenda(PADRAO_MAXIMA, ajuste)).toEqual({
      ok: true,
      valor: { ...PADRAO_MAXIMA, ofertaDeForragemNasAguas: 0.073, ofertaDeForragemNaSeca: 0.063 },
    });
  });

  it('ajusta o consumo % PV: só o consumo muda', () => {
    const ajuste = { justificativa: JUSTIFICATIVA, valores: { consumoDoPesoVivo: 0.022 } };

    expect(parametrosDeManejoDaFazenda(PADRAO_MAXIMA, ajuste)).toEqual({
      ok: true,
      valor: { ...PADRAO_MAXIMA, consumoDoPesoVivo: 0.022 },
    });
  });

  it('D-919 · ajusta o mês de início das águas da fazenda: águas a partir de outubro', () => {
    const ajuste = { justificativa: 'Chuva chega em outubro na região', valores: { mesDeInicioDasAguas: 10 } };

    expect(parametrosDeManejoDaFazenda(PADRAO_MAXIMA, ajuste)).toEqual({
      ok: true,
      valor: { ...PADRAO_MAXIMA, mesDeInicioDasAguas: 10 },
    });
  });

  it.each([
    ['vazia', ''],
    ['só com espaços', '   '],
  ])('D-048 · recusa ajuste com justificativa %s', (_caso, justificativa) => {
    expect(
      parametrosDeManejoDaFazenda(PADRAO_MAXIMA, { justificativa, valores: { consumoDoPesoVivo: 0.022 } }),
    ).toEqual({
      ok: false,
      erro: { codigo: 'ajuste_local_sem_justificativa' },
    });
  });

  it('recusa ajuste sem nenhum valor trocado', () => {
    expect(parametrosDeManejoDaFazenda(PADRAO_MAXIMA, { justificativa: JUSTIFICATIVA, valores: {} })).toEqual({
      ok: false,
      erro: { codigo: 'ajuste_local_sem_valor' },
    });
  });

  it('D-916 · recusa ajuste das faixas de lotação, que não são ajustáveis por fazenda', () => {
    const valores = { consumoDoPesoVivo: 0.022, faixasDeLotacao: { limiteDoVerde: 2, limiteDoAmarelo: 3 } };

    expect(parametrosDeManejoDaFazenda(PADRAO_MAXIMA, { justificativa: JUSTIFICATIVA, valores })).toEqual({
      ok: false,
      erro: { codigo: 'campo_nao_ajustavel', campo: 'faixasDeLotacao' },
    });
  });

  it('recusa ajuste com valor fora da faixa, pela mesma regra do padrão', () => {
    expect(
      parametrosDeManejoDaFazenda(PADRAO_MAXIMA, {
        justificativa: JUSTIFICATIVA,
        valores: { ofertaDeForragemNaSeca: 0 },
      }),
    ).toEqual({
      ok: false,
      erro: { codigo: 'parametro_de_manejo_invalido', campo: 'ofertaDeForragemNaSeca', informado: 0 },
    });
  });

  it('não altera o padrão recebido', () => {
    const copiaDoPadrao = structuredClone(PADRAO_MAXIMA);

    parametrosDeManejoDaFazenda(PADRAO_MAXIMA, { justificativa: JUSTIFICATIVA, valores: { consumoDoPesoVivo: 0.022 } });

    expect(PADRAO_MAXIMA).toEqual(copiaDoPadrao);
  });
});
