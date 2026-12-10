import { describe, expect, it } from 'vitest';
import { calcularDesvioDeConsumo, calcularDesvioDoLote } from './desvioDeConsumo.ts';

describe('D-844 · desvio do consumo esperado × real', () => {
  it('calcula a mesma fração e o mesmo texto do app atual', () => {
    const desvio = calcularDesvioDeConsumo(400, 360);
    expect(desvio).not.toBeNull();
    expect(desvio?.fracao).toBe(-0.1);
    expect(desvio?.percentual).toBe(-10);
    expect(desvio?.texto).toBe('-10.0%');
  });

  it('usa o sinal de mais quando o realizado passa do esperado', () => {
    expect(calcularDesvioDeConsumo(400, 440)?.texto).toBe('+10.0%');
  });

  it('sem esperado positivo ou com valor não finito não há desvio', () => {
    expect(calcularDesvioDeConsumo(0, 10)).toBeNull();
    expect(calcularDesvioDeConsumo(-1, 10)).toBeNull();
    expect(calcularDesvioDeConsumo(Number.NaN, 10)).toBeNull();
    expect(calcularDesvioDeConsumo(10, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('D-844 · desvio do lote pela fórmula do app atual', () => {
  it('converte os sacos esperados e realizados em g/cab/dia e aplica o mesmo desvio', () => {
    const calculado = calcularDesvioDoLote({ metaG: 1000, cabecas: 10, dias: 30, entregueKg: 270 });
    expect(calculado?.esperadoG).toBe(1000);
    expect(calculado?.realizadoG).toBe(900);
    expect(calculado?.desvio.percentual).toBe(-10);
    expect(calculado?.desvio.texto).toBe('-10.0%');
  });

  it('sem esperado, cabeças, dias ou peso não há linha', () => {
    const base = { metaG: 1000, cabecas: 10, dias: 30, entregueKg: 270 };
    expect(calcularDesvioDoLote({ ...base, metaG: 0 })).toBeNull();
    expect(calcularDesvioDoLote({ ...base, cabecas: 0 })).toBeNull();
    expect(calcularDesvioDoLote({ ...base, dias: 0 })).toBeNull();
    expect(calcularDesvioDoLote({ ...base, entregueKg: -1 })).toBeNull();
  });
});
