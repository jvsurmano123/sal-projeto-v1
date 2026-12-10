import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '../testes/index.ts';
import { diasParaARenovacao, tomDaRenovacao } from './renovacao.ts';

describe('D-624 · renovação próxima', () => {
  it('até 30 dias é crítico, até 60 é atenção e depois é neutro', () => {
    expect([30, 31, 60, 61].map((dias) => tomDaRenovacao(dias))).toEqual(['danger', 'warning', 'warning', 'neutro']);
  });

  it('conta os dias entre hoje e o fim do contrato', () => {
    expect(diasParaARenovacao(diaDeTeste('2026-12-10'), diaDeTeste('2027-01-09'))).toBe(30);
  });

  it('sem contrato fica neutro', () => {
    expect(tomDaRenovacao(null)).toBe('neutro');
  });
});
