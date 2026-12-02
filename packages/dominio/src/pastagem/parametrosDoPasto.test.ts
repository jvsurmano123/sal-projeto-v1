import { describe, expect, it } from 'vitest';
import { parametrosDaForrageiraDeTeste, parametrosDeManejoDeTeste } from '../testes/index.ts';
import { parametrosEfetivosDoPasto } from './parametrosDoPasto.ts';

const BRAQUIARAO = parametrosDaForrageiraDeTeste({
  producaoPotencial: 11000,
  diferimento: 6500,
  densidadeEmKgMsPorCm: 90,
  diasDeSafra: 150,
  alturas: { entradaEmCm: 45, saidaEmCm: 25 },
});

const MANEJO_DA_FAZENDA = parametrosDeManejoDeTeste({
  ofertaDeForragemNasAguas: 0.05,
  ofertaDeForragemNaSeca: 0.05,
  consumoDoPesoVivo: 0.025,
  faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
  mesDeInicioDasAguas: 11,
  materiaSecaDaSilagem: 0.33,
  toneladasDeSilagemPorHectare: 40,
});

const PADRAO_DO_PASTO = { forrageira: BRAQUIARAO, manejoDaFazenda: MANEJO_DA_FAZENDA };

const PARAMETROS_DO_PADRAO = {
  producaoPotencial: 11000,
  diferimento: 6500,
  densidadeEmKgMsPorCm: 90,
  diasDeSafra: 150,
  alturas: { entradaEmCm: 45, saidaEmCm: 25 },
  ofertaDeForragemNasAguas: 0.05,
  ofertaDeForragemNaSeca: 0.05,
};

const JUSTIFICATIVA = 'Pasto 17 em baixada úmida produz menos que a tabela';

describe('D-913 · D-048 · parametrosEfetivosDoPasto: padrão da forrageira ou ajuste local com justificativa', () => {
  it('sem ajuste devolve o padrão da forrageira com a OF da fazenda', () => {
    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO)).toEqual({ ok: true, valor: PARAMETROS_DO_PADRAO });
  });

  it('a OF vem do manejo já ajustado da fazenda (D-916)', () => {
    const manejoAjustado = parametrosDeManejoDeTeste({ ...MANEJO_DA_FAZENDA, ofertaDeForragemNaSeca: 0.063 });

    expect(parametrosEfetivosDoPasto({ forrageira: BRAQUIARAO, manejoDaFazenda: manejoAjustado })).toEqual({
      ok: true,
      valor: { ...PARAMETROS_DO_PADRAO, ofertaDeForragemNaSeca: 0.063 },
    });
  });

  it('ajuste da produção potencial: só a produção muda (spec 0005 4.2, pastos 17 a 36 com 9.500)', () => {
    const ajuste = { justificativa: JUSTIFICATIVA, valores: { producaoPotencial: 9500 } };

    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, ajuste)).toEqual({
      ok: true,
      valor: { ...PARAMETROS_DO_PADRAO, producaoPotencial: 9500 },
    });
  });

  it('ajuste do diferimento: só o diferimento muda', () => {
    const ajuste = { justificativa: JUSTIFICATIVA, valores: { diferimento: 4000 } };

    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, ajuste)).toEqual({
      ok: true,
      valor: { ...PARAMETROS_DO_PADRAO, diferimento: 4000 },
    });
  });

  it('ajuste da OF das águas do pasto: só a OF das águas muda', () => {
    const ajuste = { justificativa: JUSTIFICATIVA, valores: { ofertaDeForragemNasAguas: 0.073 } };

    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, ajuste)).toEqual({
      ok: true,
      valor: { ...PARAMETROS_DO_PADRAO, ofertaDeForragemNasAguas: 0.073 },
    });
  });

  it('ajuste de vários campos ao mesmo tempo muda só os ajustados', () => {
    const ajuste = {
      justificativa: JUSTIFICATIVA,
      valores: { producaoPotencial: 9500, diferimento: 4000, ofertaDeForragemNaSeca: 0.063 },
    };

    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, ajuste)).toEqual({
      ok: true,
      valor: { ...PARAMETROS_DO_PADRAO, producaoPotencial: 9500, diferimento: 4000, ofertaDeForragemNaSeca: 0.063 },
    });
  });

  it.each([
    ['vazia', ''],
    ['só com espaços e quebra de linha', ' \n '],
  ])('D-048 · recusa ajuste com justificativa %s', (_caso, justificativa) => {
    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, { justificativa, valores: { diferimento: 4000 } })).toEqual({
      ok: false,
      erro: { codigo: 'ajuste_local_sem_justificativa' },
    });
  });

  it('recusa ajuste sem nenhum valor trocado', () => {
    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, { justificativa: JUSTIFICATIVA, valores: {} })).toEqual({
      ok: false,
      erro: { codigo: 'ajuste_local_sem_valor' },
    });
  });

  it('D-913 · recusa ajuste de campo que não é do pasto (consumo % PV é da fazenda, D-916)', () => {
    const valores = { diferimento: 4000, consumoDoPesoVivo: 0.03 };

    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, { justificativa: JUSTIFICATIVA, valores })).toEqual({
      ok: false,
      erro: { codigo: 'campo_nao_ajustavel', campo: 'consumoDoPesoVivo' },
    });
  });

  it('recusa ajuste de produção abaixo do diferimento do padrão: o suporte das águas ficaria negativo', () => {
    const ajuste = { justificativa: JUSTIFICATIVA, valores: { producaoPotencial: 6000 } };

    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, ajuste)).toEqual({
      ok: false,
      erro: { codigo: 'diferimento_acima_da_producao_potencial', diferimento: 6500, producaoPotencial: 6000 },
    });
  });

  it('recusa ajuste de OF zero, pela mesma regra do padrão', () => {
    const ajuste = { justificativa: JUSTIFICATIVA, valores: { ofertaDeForragemNasAguas: 0 } };

    expect(parametrosEfetivosDoPasto(PADRAO_DO_PASTO, ajuste)).toEqual({
      ok: false,
      erro: { codigo: 'parametro_de_manejo_invalido', campo: 'ofertaDeForragemNasAguas', informado: 0 },
    });
  });

  it('não altera o padrão recebido', () => {
    const copiaDoPadrao = structuredClone(PADRAO_DO_PASTO);

    parametrosEfetivosDoPasto(PADRAO_DO_PASTO, { justificativa: JUSTIFICATIVA, valores: { diferimento: 4000 } });

    expect(PADRAO_DO_PASTO).toEqual(copiaDoPadrao);
  });
});
