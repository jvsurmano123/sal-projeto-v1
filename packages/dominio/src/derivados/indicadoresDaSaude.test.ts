import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '../testes/index.ts';
import {
  areasDaSaude,
  calcularSaudeDoCliente,
  FAIXAS_INICIAIS_DA_SAUDE,
  indicadoresDaSaude,
  notaDosResultados,
  PESOS_INICIAIS_DA_SAUDE,
  type NotasDosComponentes,
} from './index.ts';

const HOJE = diaDeTeste('2026-12-10');

function nota(notas: NotasDosComponentes, primeiroLancamentoEm = diaDeTeste('2026-01-05')) {
  return calcularSaudeDoCliente({
    hoje: HOJE,
    primeiroLancamentoEm,
    notas,
    pesos: PESOS_INICIAIS_DA_SAUDE,
    faixas: FAIXAS_INICIAIS_DA_SAUDE,
  });
}

function mesesCom(valor: number): ReadonlyArray<number | null> {
  return [valor, valor, null, null, null, null, null, null, null, null, null, null];
}

describe('D-941 · pesos 40, 25, 25 e 10', () => {
  it('cada componente sozinho em 100, com os outros em 0, vale exatamente o seu peso', () => {
    const zerados = { resultados: 0, alertas: 0, rotina: 0, satisfacao: 0 };
    expect(nota({ ...zerados, resultados: 100 }).nota).toBe(40);
    expect(nota({ ...zerados, alertas: 100 }).nota).toBe(25);
    expect(nota({ ...zerados, rotina: 100 }).nota).toBe(25);
    expect(nota({ ...zerados, satisfacao: 100 }).nota).toBe(10);
  });

  it('D-988 · com dois componentes de pesos diferentes, a redistribuição respeita a proporção 40 para 10', () => {
    expect(nota({ resultados: 100, satisfacao: 0 }).nota).toBe(80);
  });

  it('D-988 · com três componentes, a nota sem satisfação usa 40, 25 e 25', () => {
    expect(nota({ resultados: 0, alertas: 100, rotina: 100 }).nota).toBe(56);
  });

  it('D-874 · com 31 dias de lançamentos a nota continua calculada', () => {
    expect(nota({ alertas: 100 }, diaDeTeste('2026-11-09')).situacao).toBe('calculada');
  });
});

describe('D-1020 · resultados vêm das metas publicadas da fazenda', () => {
  it('cada indicador com meta e realizado entra com peso 1 na área do seu mapa', () => {
    const indicadores = indicadoresDaSaude([
      { id: 'gmd', logica: 'Maior é melhor', meta: 0.5, realizado: mesesCom(0.6) },
      { id: 'mortalidade', logica: 'Menor é melhor', meta: 2, realizado: mesesCom(5) },
      { id: 'consumo', logica: 'Perto é melhor', meta: 100, realizado: mesesCom(80) },
      { id: 'lotacao', logica: 'Perto é melhor', meta: 1, realizado: mesesCom(1) },
    ]);
    expect(indicadores).toEqual([
      { area: 'rebanho', estado: 'ok', peso: 1 },
      { area: 'rebanho', estado: 'danger', peso: 1 },
      { area: 'nutricao', estado: 'warning', peso: 1 },
      { area: 'pastagem', estado: 'ok', peso: 1 },
    ]);
    expect(notaDosResultados(indicadores)).toBe(50);
  });

  it('indicador sem meta, sem realizado ou fora do mapa de áreas não conta', () => {
    expect(
      indicadoresDaSaude([
        { id: 'gmd', logica: 'Maior é melhor', meta: null, realizado: mesesCom(0.6) },
        { id: 'mortalidade', logica: 'Menor é melhor', meta: 2, realizado: [] },
        { id: 'peso-ao-abate', logica: 'Maior é melhor', meta: 500, realizado: mesesCom(520) },
      ]),
    ).toEqual([]);
  });
});

describe('D-155 · semáforo das cinco áreas', () => {
  it('rebanho, nutrição e pastagem vêm dos indicadores, a rotina vem da nota da rotina e a sanidade fica sem base', () => {
    const areas = areasDaSaude(
      [
        { area: 'rebanho', estado: 'ok', peso: 1 },
        { area: 'rebanho', estado: 'warning', peso: 1 },
        { area: 'nutricao', estado: 'danger', peso: 1 },
        { area: 'pastagem', estado: 'ok', peso: 1 },
      ],
      55,
      FAIXAS_INICIAIS_DA_SAUDE,
    );
    expect(areas).toEqual({
      nutricao: 'vermelho',
      pastagem: 'verde',
      sanidade: 'sem_base',
      rebanho: 'amarelo',
      rotina: 'amarelo',
    });
  });

  it('a rotina segue as faixas: 70 é verde, 39 é vermelho e sem nota fica sem base', () => {
    expect(areasDaSaude([], 70, FAIXAS_INICIAIS_DA_SAUDE).rotina).toBe('verde');
    expect(areasDaSaude([], 39, FAIXAS_INICIAIS_DA_SAUDE).rotina).toBe('vermelho');
    expect(areasDaSaude([], undefined, FAIXAS_INICIAIS_DA_SAUDE).rotina).toBe('sem_base');
  });
});
