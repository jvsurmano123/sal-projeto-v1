import type { SistemaDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { diasDoGiro, kgMedioPorDia, necessidadeDoGiro } from './calculosDaDieta.ts';

const SISTEMA: SistemaDaDietaDaTelaDeNutricao = {
  id: 'conf',
  nome: 'Confinamento',
  descricao: '',
  ingredientes: ['Silagem', 'Núcleo'],
  entradas: 100,
  origemDasEntradas: '',
  periodo: '',
  comprarAte: {},
  fases: [
    { nome: 'Adaptação', dias: 10, kgPorCabecaDia: 20, composicaoPct: { Silagem: 90, Núcleo: 10 } },
    { nome: 'Terminação', dias: 20, kgPorCabecaDia: 10, composicaoPct: { Silagem: 50 } },
  ],
};

describe('D-122 · necessidade de insumos do próximo giro da dieta planejada', () => {
  it('soma os dias das fases', () => {
    expect(diasDoGiro(SISTEMA)).toBe(30);
  });

  it('multiplica dias × kg/cab/dia × participação × entradas, em toneladas', () => {
    expect(necessidadeDoGiro(SISTEMA)).toEqual([
      { ingrediente: 'Silagem', toneladas: 28 },
      { ingrediente: 'Núcleo', toneladas: 2 },
    ]);
  });

  it('faz a média do kg/cab/dia do ciclo ponderada pelos dias de cada fase', () => {
    expect(kgMedioPorDia(SISTEMA)).toBeCloseTo(40 / 3);
  });
});

const DIETA_LIDA: SistemaDaDietaDaTelaDeNutricao = {
  id: 'conf',
  nome: 'Confinamento',
  descricao: 'Garrotes no cocho',
  ingredientes: ['Milho', 'Núcleo'],
  entradas: 100,
  origemDasEntradas: 'compra',
  periodo: 'junho a setembro',
  comprarAte: { Milho: '2026-06-01', Núcleo: '2026-06-10' },
  fases: [
    { nome: 'Adaptação', dias: 14, kgPorCabecaDia: 6.5, composicaoPct: { Milho: 70, Núcleo: 30 } },
    { nome: 'Terminação', dias: 86, kgPorCabecaDia: 8, composicaoPct: { Milho: 70, Núcleo: 30 } },
  ],
};

describe('T-223 · D-122 · a dieta lida da página alimenta a projeção', () => {
  it('a necessidade do giro sai das fases e dos ingredientes no formato que o leitor entrega', () => {
    expect(necessidadeDoGiro(DIETA_LIDA)).toEqual([
      { ingrediente: 'Milho', toneladas: 54.53 },
      { ingrediente: 'Núcleo', toneladas: 23.37 },
    ]);
  });
});
