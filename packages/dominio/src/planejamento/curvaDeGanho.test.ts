import { describe, expect, it } from 'vitest';
import { validarCurvaDeGanho } from './curvaDeGanho.ts';

const DISTRIBUICAO_DA_SPEC_0005 = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

const REPASSE = { ganhoAnualPorCabeca: 6, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005 };

describe('D-915 · spec 0005 (4.3) · validarCurvaDeGanho: as 12 frações do ano somam 1', () => {
  it('aceita a curva da planilha (16% jan … 0% set … 15% dez) com o grupo Repasse (6 @/ano, saída 525 kg)', () => {
    expect(validarCurvaDeGanho(REPASSE)).toEqual({ ok: true, valor: REPASSE });
  });

  it('aceita a curva com todo o ganho num mês só', () => {
    const distribuicaoMensal = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

    expect(validarCurvaDeGanho({ ...REPASSE, distribuicaoMensal }).ok).toBe(true);
  });

  it('aceita a soma 1 com o erro de arredondamento do ponto flutuante', () => {
    const distribuicaoMensal = [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0, 0];

    expect(distribuicaoMensal.reduce((total, fracao) => total + fracao, 0)).not.toBe(1);
    expect(validarCurvaDeGanho({ ...REPASSE, distribuicaoMensal }).ok).toBe(true);
  });

  it('recusa curva que soma 0,99', () => {
    const distribuicaoMensal = [0.15, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

    const resultado = validarCurvaDeGanho({ ...REPASSE, distribuicaoMensal });

    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.erro.codigo).toBe('curva_de_ganho_nao_soma_1');
    expect(!resultado.ok && 'soma' in resultado.erro && resultado.erro.soma).toBeCloseTo(0.99, 9);
  });

  it('recusa curva que soma mais que 1', () => {
    const distribuicaoMensal = [0.17, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

    expect(validarCurvaDeGanho({ ...REPASSE, distribuicaoMensal })).toMatchObject({
      ok: false,
      erro: { codigo: 'curva_de_ganho_nao_soma_1' },
    });
  });

  it.each([
    ['11 meses', DISTRIBUICAO_DA_SPEC_0005.slice(0, 11)],
    ['13 meses', [...DISTRIBUICAO_DA_SPEC_0005, 0]],
    ['nenhum mês', []],
  ])('recusa curva com %s', (_caso, distribuicaoMensal) => {
    expect(validarCurvaDeGanho({ ...REPASSE, distribuicaoMensal })).toEqual({
      ok: false,
      erro: { codigo: 'curva_de_ganho_sem_12_meses', meses: distribuicaoMensal.length },
    });
  });

  it.each([
    ['negativa em março', 3, -0.15],
    ['acima de 1 em julho', 7, 1.02],
    ['NaN em dezembro', 12, Number.NaN],
  ])('recusa fração do mês %s, mesmo que a soma feche', (_caso, mes, informado) => {
    const distribuicaoMensal = DISTRIBUICAO_DA_SPEC_0005.map((fracao, indice) =>
      indice + 1 === mes ? informado : fracao,
    );

    expect(validarCurvaDeGanho({ ...REPASSE, distribuicaoMensal })).toEqual({
      ok: false,
      erro: { codigo: 'fracao_do_mes_invalida', mes, informado },
    });
  });

  it.each([
    ['zero, como Vaca e Novilha sem ganho na planilha', 0],
    ['negativo', -5.5],
    ['infinito', Number.POSITIVE_INFINITY],
  ])('recusa ganho anual %s', (_caso, ganhoAnualPorCabeca) => {
    expect(validarCurvaDeGanho({ ...REPASSE, ganhoAnualPorCabeca })).toEqual({
      ok: false,
      erro: { codigo: 'ganho_anual_invalido', informado: ganhoAnualPorCabeca },
    });
  });

  it.each([
    ['zero', 0],
    ['NaN', Number.NaN],
  ])('recusa peso de saída %s', (_caso, pesoDeSaidaEmQuilos) => {
    expect(validarCurvaDeGanho({ ...REPASSE, pesoDeSaidaEmQuilos })).toEqual({
      ok: false,
      erro: { codigo: 'peso_de_saida_invalido', informado: pesoDeSaidaEmQuilos },
    });
  });
});
