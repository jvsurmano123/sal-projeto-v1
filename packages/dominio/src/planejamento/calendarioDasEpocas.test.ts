import { describe, expect, it } from 'vitest';
import { criarDias, type Dias } from '../compartilhado/dias.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { mesDoAnoDeTeste } from '../testes/index.ts';
import { calendarioDasEpocas, type CalendarioDasEpocas } from './calendarioDasEpocas.ts';

const NOVEMBRO = mesDoAnoDeTeste(11);

function dias(informado: number): Dias {
  const resultado = criarDias(informado);
  if (!resultado.ok) {
    throw new ErroInterno(`dias inválidos: ${String(informado)}`);
  }
  return resultado.valor;
}

function calendarioValido(ano: number, diasDeSafra: number, mesDeInicioDasAguas = NOVEMBRO): CalendarioDasEpocas {
  const resultado = calendarioDasEpocas({ ano, mesDeInicioDasAguas, diasDeSafra: dias(diasDeSafra) });
  if (!resultado.ok) {
    throw new ErroInterno(`calendário inválido: ${resultado.erro.codigo}`);
  }
  return resultado.valor;
}

describe('D-919 · spec 0006 F-01 · meses de cada época', () => {
  const calendario = calendarioValido(2027, 150);

  it('150 dias de safra com início em novembro: nov, dez, jan, fev e mar nas águas', () => {
    expect(calendario.epocas.aguas.meses).toEqual([11, 12, 1, 2, 3]);
  });

  it('os outros 7 meses (abr a out) ficam na seca', () => {
    expect(calendario.epocas.seca.meses).toEqual([4, 5, 6, 7, 8, 9, 10]);
  });

  it('cada mês das águas vale 150 ÷ 5 = 30 dias e cada mês da seca vale 215 ÷ 7 dias', () => {
    expect(calendario.epocas.aguas.diasPorMes).toBe(30);
    expect(calendario.epocas.seca.diasPorMes).toBeCloseTo(215 / 7, 12);
  });

  it('a época tem os dias de safra nas águas e o resto do ano de 365 dias na seca', () => {
    expect(calendario.epocas.aguas.diasDaEpoca).toBe(150);
    expect(calendario.epocas.seca.diasDaEpoca).toBe(215);
  });

  it('guarda o ano civil do planejamento', () => {
    expect(calendario.ano).toBe(2027);
  });

  it('F-06 · os dias de calendário das águas de 2027 são 151 (61 em nov e dez, 90 de jan a mar)', () => {
    const diasDasAguas = calendario.epocas.aguas.diasDeCalendario;
    expect(diasDasAguas).toHaveLength(151);
    expect(diasDasAguas[0]).toBe('2027-01-01');
    expect(diasDasAguas.at(-1)).toBe('2027-12-31');
    expect(diasDasAguas).not.toContain('2027-04-01');
  });

  it('F-06 · os dias de calendário da seca de 2027 são os 214 dias de abril a outubro', () => {
    const diasDaSeca = calendario.epocas.seca.diasDeCalendario;
    expect(diasDaSeca).toHaveLength(214);
    expect(diasDaSeca[0]).toBe('2027-04-01');
    expect(diasDaSeca.at(-1)).toBe('2027-10-31');
  });

  it('em ano bissexto (2028) fevereiro tem 29 dias e as águas somam 152 dias de calendário', () => {
    expect(calendarioValido(2028, 150).epocas.aguas.diasDeCalendario).toHaveLength(152);
  });
});

describe('D-919 · spec 0006 F-01 · número de meses das águas = round(dias de safra ÷ 30,42)', () => {
  it('160 dias arredondam para 5 meses de 32 dias', () => {
    const calendario = calendarioValido(2027, 160);
    expect(calendario.epocas.aguas.meses).toEqual([11, 12, 1, 2, 3]);
    expect(calendario.epocas.aguas.diasPorMes).toBe(32);
  });

  it('170 dias arredondam para 6 meses (nov a abr) e a seca fica com 6 meses de 195 ÷ 6 dias', () => {
    const calendario = calendarioValido(2027, 170);
    expect(calendario.epocas.aguas.meses).toEqual([11, 12, 1, 2, 3, 4]);
    expect(calendario.epocas.seca.meses).toEqual([5, 6, 7, 8, 9, 10]);
    expect(calendario.epocas.seca.diasPorMes).toBeCloseTo(195 / 6, 12);
  });

  it('o mês de início das águas é ajustável por fazenda: outubro com 150 dias dá out a fev', () => {
    const calendario = calendarioValido(2027, 150, mesDoAnoDeTeste(10));
    expect(calendario.epocas.aguas.meses).toEqual([10, 11, 12, 1, 2]);
    expect(calendario.epocas.seca.meses).toEqual([3, 4, 5, 6, 7, 8, 9]);
  });
});

describe('D-919 · spec 0006 F-01 · calendário que não fecha é erro de regra', () => {
  it.each([2027.5, 999, -2027, 10000])('ano %s é recusado', (ano) => {
    expect(calendarioDasEpocas({ ano, mesDeInicioDasAguas: NOVEMBRO, diasDeSafra: dias(150) })).toEqual({
      ok: false,
      erro: { codigo: 'ano_do_planejamento_invalido', informado: ano },
    });
  });

  it.each([
    ['águas sem mês inteiro', 10],
    ['seca sem mês inteiro', 360],
  ])('%s (%s dias de safra) é recusado', (_, diasDeSafra) => {
    expect(calendarioDasEpocas({ ano: 2027, mesDeInicioDasAguas: NOVEMBRO, diasDeSafra: dias(diasDeSafra) })).toEqual({
      ok: false,
      erro: { codigo: 'epoca_sem_mes', diasDeSafra },
    });
  });
});
