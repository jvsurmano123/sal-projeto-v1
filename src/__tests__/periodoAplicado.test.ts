import { describe, it, expect, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  ehDiaValido,
  ehPeriodoValido,
  usePeriodoAplicado,
  PAUSA_DO_PERIODO_MS,
} from '@/features/reports/hooks/usePeriodoAplicado';

describe('ehDiaValido', () => {
  it('aceita um dia real entre 2000 e 2100', () => {
    expect(ehDiaValido('2026-11-18')).toBe(true);
    expect(ehDiaValido('2000-01-01')).toBe(true);
    expect(ehDiaValido('2024-02-29')).toBe(true); // bissexto
  });

  it('recusa o que o campo emite enquanto o ano está sendo digitado', () => {
    for (const v of ['0002-11-01', '0020-11-01', '0202-11-01', '1999-12-31', '2101-01-01']) {
      expect(ehDiaValido(v)).toBe(false);
    }
  });

  it('recusa vazio, formato errado e dia que não existe', () => {
    for (const v of ['', '2026-11', '18/11/2026', '2026-13-01', '2026-02-30', '2025-02-29', 'abc']) {
      expect(ehDiaValido(v)).toBe(false);
    }
  });
});

describe('ehPeriodoValido', () => {
  it('aceita início igual ou antes do fim', () => {
    expect(ehPeriodoValido('2026-11-01', '2026-11-18')).toBe(true);
    expect(ehPeriodoValido('2026-11-18', '2026-11-18')).toBe(true);
  });

  it('recusa início depois do fim ou qualquer ponta inválida', () => {
    expect(ehPeriodoValido('2026-12-01', '2026-11-18')).toBe(false);
    expect(ehPeriodoValido('', '2026-11-18')).toBe(false);
    expect(ehPeriodoValido('2026-11-01', '0002-11-18')).toBe(false);
  });
});

describe('usePeriodoAplicado', () => {
  afterEach(() => vi.useRealTimers());

  function montar(inicio: string, fim: string) {
    vi.useFakeTimers();
    return renderHook(({ i, f }) => usePeriodoAplicado(i, f), { initialProps: { i: inicio, f: fim } });
  }
  const andar = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

  it('começa com o período recebido', () => {
    const { result } = montar('2026-11-01', '2026-11-18');
    expect(result.current).toEqual({ inicio: '2026-11-01', fim: '2026-11-18' });
  });

  it('só aplica um período novo depois da pausa', () => {
    const { result, rerender } = montar('2026-11-01', '2026-11-18');
    rerender({ i: '2026-10-01', f: '2026-11-18' });
    andar(PAUSA_DO_PERIODO_MS - 1);
    expect(result.current.inicio).toBe('2026-11-01');
    andar(1);
    expect(result.current).toEqual({ inicio: '2026-10-01', fim: '2026-11-18' });
  });

  it('cada tecla reinicia a pausa: só o último valor é aplicado', () => {
    const { result, rerender } = montar('2026-11-01', '2026-11-18');
    rerender({ i: '2026-10-01', f: '2026-11-18' });
    andar(PAUSA_DO_PERIODO_MS - 50);
    rerender({ i: '2026-09-01', f: '2026-11-18' });
    andar(PAUSA_DO_PERIODO_MS - 50);
    expect(result.current.inicio).toBe('2026-11-01');
    andar(50);
    expect(result.current.inicio).toBe('2026-09-01');
  });

  it('valor inválido no meio (ano incompleto, vazio, invertido) nunca é aplicado e mantém o último válido', () => {
    const { result, rerender } = montar('2026-11-01', '2026-11-18');
    for (const i of ['0002-11-01', '', '2027-01-01']) {
      rerender({ i, f: '2026-11-18' });
      andar(PAUSA_DO_PERIODO_MS * 3);
      expect(result.current).toEqual({ inicio: '2026-11-01', fim: '2026-11-18' });
    }
  });

  it('voltar ao valor já aplicado durante a espera cancela a troca', () => {
    const { result, rerender } = montar('2026-11-01', '2026-11-18');
    rerender({ i: '2026-10-01', f: '2026-11-18' });
    andar(PAUSA_DO_PERIODO_MS - 100);
    rerender({ i: '2026-11-01', f: '2026-11-18' });
    andar(PAUSA_DO_PERIODO_MS * 3);
    expect(result.current).toEqual({ inicio: '2026-11-01', fim: '2026-11-18' });
  });
});
