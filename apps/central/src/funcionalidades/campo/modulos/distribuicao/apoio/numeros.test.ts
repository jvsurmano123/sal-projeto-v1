import { describe, expect, it } from 'vitest';
import { diaAnterior, diasAntes, foraDaJanelaDoCampo } from './numeros.ts';

describe('D-995 · o retroativo avisa quando o dia saiu da janela do aparelho', () => {
  it('conta os dias para trás', () => {
    expect(diaAnterior('2026-12-03')).toBe('2026-12-02');
    expect(diasAntes('2026-12-03', 62)).toBe('2026-10-02');
  });

  it('o dia no limite e um dia antes ficam dentro da janela', () => {
    expect(foraDaJanelaDoCampo('2026-10-02', '2026-12-03')).toBe(false);
    expect(foraDaJanelaDoCampo('2026-12-02', '2026-12-03')).toBe(false);
  });

  it('o primeiro dia fora da janela avisa', () => {
    expect(foraDaJanelaDoCampo('2026-10-01', '2026-12-03')).toBe(true);
  });

  it('sem dia escolhido e no futuro não avisa a janela', () => {
    expect(foraDaJanelaDoCampo('', '2026-12-03')).toBe(false);
    expect(foraDaJanelaDoCampo('2026-12-04', '2026-12-03')).toBe(false);
  });
});
