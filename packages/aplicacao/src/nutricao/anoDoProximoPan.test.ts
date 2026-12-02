import { fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { criarRelogioEmMemoria } from '../testes/emMemoria.ts';
import { criarAnoDoProximoPan } from './anoDoProximoPan.ts';

const CUIABA = fusoDeTeste('America/Cuiaba');

describe('D-078 · D-730 · T-220 · o editor abre o PAN do ano civil seguinte ao dia da fazenda', () => {
  it('em 01/12/2026 abre o PAN 2027', () => {
    const anoDoProximoPan = criarAnoDoProximoPan({
      relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-01T12:00:00-04:00')),
      fuso: CUIABA,
    });

    expect(anoDoProximoPan()).toBe(2027);
  });

  it('usa o dia da fazenda: 31/12 às 22h em Cuiabá ainda é 2026, mesmo já sendo 2027 em UTC', () => {
    const anoDoProximoPan = criarAnoDoProximoPan({
      relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-31T22:00:00-04:00')),
      fuso: CUIABA,
    });

    expect(anoDoProximoPan()).toBe(2027);
  });
});
