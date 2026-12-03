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
