import { describe, expect, it } from 'vitest';
import { fracaoDeTeste, reaisPorKgDeTeste } from '../testes/index.ts';
import { custoDoSuplementoPorKg, reaisPorKgDeReaisPorTonelada, SEM_PRECO } from './custoDoSuplemento.ts';

const NUCLEO_MINERAL = reaisPorKgDeTeste(4);
const SAL_COMUM = reaisPorKgDeTeste(1);

describe('D-084 · D-722 · spec 0006 (R-05) · custo do suplemento por kg pela fórmula', () => {
  it('PAN-07: 60% × R$ 4,00 + 40% × R$ 1,00 = R$ 2,80/kg', () => {
    const resultado = custoDoSuplementoPorKg([
      { inclusao: fracaoDeTeste(0.6), custo: NUCLEO_MINERAL },
      { inclusao: fracaoDeTeste(0.4), custo: SAL_COMUM },
    ]);

    expect(resultado.ok).toBe(true);
    expect(resultado.ok && resultado.valor).toBeCloseTo(2.8, 9);
  });

  it('Proteinado P: 40% × R$ 5,00 + 60% × R$ 1,50 = R$ 2,90/kg', () => {
    const resultado = custoDoSuplementoPorKg([
      { inclusao: fracaoDeTeste(0.4), custo: reaisPorKgDeTeste(5) },
      { inclusao: fracaoDeTeste(0.6), custo: reaisPorKgDeTeste(1.5) },
    ]);

    expect(resultado.ok && resultado.valor).toBeCloseTo(2.9, 9);
  });

  it('PAN-08 · D-043 · P-05: um insumo sem custo deixa o suplemento "sem preço", nunca R$ 0', () => {
    const resultado = custoDoSuplementoPorKg([
      { inclusao: fracaoDeTeste(0.6), custo: NUCLEO_MINERAL },
      { inclusao: fracaoDeTeste(0.4), custo: SEM_PRECO },
    ]);

    expect(resultado).toEqual({ ok: true, valor: SEM_PRECO });
  });

  it('recusa fórmula sem insumos', () => {
    expect(custoDoSuplementoPorKg([])).toEqual({ ok: false, erro: { codigo: 'formula_sem_insumos' } });
  });

  it('recusa fórmula cujas inclusões não somam 100%', () => {
    const resultado = custoDoSuplementoPorKg([
      { inclusao: fracaoDeTeste(0.6), custo: NUCLEO_MINERAL },
      { inclusao: fracaoDeTeste(0.3), custo: SAL_COMUM },
    ]);

    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.erro.codigo).toBe('inclusao_da_formula_nao_soma_um');
    expect(!resultado.ok && 'soma' in resultado.erro && resultado.erro.soma).toBeCloseTo(0.9, 9);
  });
});

describe('spec 0006 (P-04) · custo do insumo do app atual em R$/t vira R$/kg', () => {
  it('PAN-14: R$ 6.500,00/t = R$ 6,50/kg', () => {
    expect(reaisPorKgDeReaisPorTonelada(6500)).toEqual({ ok: true, valor: 6.5 });
  });

  it('recusa custo negativo', () => {
    expect(reaisPorKgDeReaisPorTonelada(-1)).toEqual({
      ok: false,
      erro: { codigo: 'reais_por_kg_invalido', informado: -1 },
    });
  });
});
