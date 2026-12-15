import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '../testes/index.ts';
import {
  areasDosIndicadores,
  calcularSaudeDoCliente,
  estadoDaArea,
  FAIXAS_INICIAIS_DA_SAUDE,
  PESOS_INICIAIS_DA_SAUDE,
  type NotasDosComponentes,
} from './index.ts';

const HOJE = diaDeTeste('2026-12-10');
const LANCAMENTO_ANTIGO = diaDeTeste('2026-01-05');

function saude({
  primeiroLancamentoEm = LANCAMENTO_ANTIGO,
  notas,
  hoje = HOJE,
}: {
  readonly primeiroLancamentoEm?: ReturnType<typeof diaDeTeste> | null;
  readonly notas: NotasDosComponentes;
  readonly hoje?: ReturnType<typeof diaDeTeste>;
}) {
  return calcularSaudeDoCliente({
    hoje,
    primeiroLancamentoEm,
    notas,
    pesos: PESOS_INICIAIS_DA_SAUDE,
    faixas: FAIXAS_INICIAIS_DA_SAUDE,
  });
}

describe('D-941 · faixas do semáforo da nota de saúde', () => {
  it('70 ou mais é verde, 40 a 69 é amarelo e abaixo de 40 é vermelho', () => {
    expect([70, 69, 40, 39].map((nota) => saude({ notas: { alertas: nota } }).faixa)).toEqual([
      'verde',
      'amarelo',
      'amarelo',
      'vermelho',
    ]);
  });

  it('a nota é a média ponderada dos pesos publicados', () => {
    const nota = saude({
      notas: { resultados: 100, alertas: 100, rotina: 100, satisfacao: 0 },
    });
    expect(nota.nota).toBe(90);
    expect(nota.faixa).toBe('verde');
  });
});

describe('D-988 · componente faltando redistribui o peso', () => {
  it('com um componente, ele vale a nota inteira', () => {
    expect(saude({ notas: { alertas: 60 } }).nota).toBe(60);
  });

  it('com dois componentes, a média é pelos pesos que restaram', () => {
    expect(saude({ notas: { alertas: 80, rotina: 40 } }).nota).toBe(60);
  });

  it('com três componentes, o peso da satisfação sai da conta', () => {
    expect(saude({ notas: { resultados: 100, alertas: 50, rotina: 25 } }).nota).toBe(65);
  });

  it('sem nenhum componente fica sem nota, nunca vermelho', () => {
    expect(saude({ notas: {} })).toMatchObject({
      situacao: 'sem_nota',
      nota: null,
      faixa: 'sem_base',
      faixaSemSatisfacao: 'sem_base',
    });
  });
});

describe('D-643 · o consultor vê a nota sem a satisfação', () => {
  it('a nota sem satisfação exclui o componente e redistribui o peso', () => {
    const calculada = saude({ notas: { resultados: 100, alertas: 100, rotina: 100, satisfacao: 0 } });
    expect(calculada.notaSemSatisfacao).toBe(100);
    expect(calculada.faixaSemSatisfacao).toBe('verde');
  });

  it('só com satisfação, a nota do consultor fica sem base', () => {
    const calculada = saude({ notas: { satisfacao: 90 } });
    expect(calculada.nota).toBe(90);
    expect(calculada.notaSemSatisfacao).toBeNull();
    expect(calculada.faixaSemSatisfacao).toBe('sem_base');
  });
});

describe('D-874 · cliente novo só tem nota depois de 30 dias de lançamentos', () => {
  it('com 29 dias de lançamentos, aparece em implantação', () => {
    expect(saude({ primeiroLancamentoEm: diaDeTeste('2026-11-11'), notas: { alertas: 100 } })).toMatchObject({
      situacao: 'em_implantacao',
      nota: null,
      faixa: 'em_implantacao',
    });
  });

  it('ao completar 30 dias, a nota é calculada', () => {
    expect(saude({ primeiroLancamentoEm: diaDeTeste('2026-11-10'), notas: { alertas: 100 } })).toMatchObject({
      situacao: 'calculada',
      nota: 100,
      faixa: 'verde',
    });
  });

  it('sem nenhum lançamento, também fica em implantação', () => {
    expect(saude({ primeiroLancamentoEm: null, notas: { alertas: 100 } }).situacao).toBe('em_implantacao');
  });
});

describe('D-155 · semáforo por área', () => {
  it('a área mostra o pior estado entre os seus indicadores', () => {
    const areas = areasDosIndicadores([
      { area: 'nutricao', estado: 'ok' },
      { area: 'nutricao', estado: 'danger' },
      { area: 'pastagem', estado: 'warning' },
      { area: 'rebanho', estado: 'ok' },
    ]);
    expect(areas).toEqual({
      nutricao: 'vermelho',
      pastagem: 'amarelo',
      sanidade: 'sem_base',
      rebanho: 'verde',
      rotina: 'sem_base',
    });
  });

  it('área sem indicador fica sem base', () => {
    expect(estadoDaArea([])).toBe('sem_base');
  });

  it('as áreas recebidas entram na nota calculada', () => {
    const calculada = calcularSaudeDoCliente({
      hoje: HOJE,
      primeiroLancamentoEm: LANCAMENTO_ANTIGO,
      notas: { alertas: 50 },
      pesos: PESOS_INICIAIS_DA_SAUDE,
      faixas: FAIXAS_INICIAIS_DA_SAUDE,
      areas: { nutricao: 'vermelho', rebanho: 'verde' },
    });
    expect(calculada.areas).toEqual({
      nutricao: 'vermelho',
      pastagem: 'sem_base',
      sanidade: 'sem_base',
      rebanho: 'verde',
      rotina: 'sem_base',
    });
  });
});

describe('D-941 · pesos e faixas vêm do padrão publicado', () => {
  it('usa os pesos e as faixas recebidos, e não as constantes iniciais', () => {
    const calculada = calcularSaudeDoCliente({
      hoje: HOJE,
      primeiroLancamentoEm: LANCAMENTO_ANTIGO,
      notas: { resultados: 100, alertas: 0 },
      pesos: { resultados: 80, alertas: 20, rotina: 0, satisfacao: 0 },
      faixas: { verde: 95, amarelo: 85 },
    });
    expect(calculada.nota).toBe(80);
    expect(calculada.faixa).toBe('vermelho');
    expect(saude({ notas: { resultados: 100, alertas: 0 } })).toMatchObject({ nota: 62, faixa: 'amarelo' });
  });
});
