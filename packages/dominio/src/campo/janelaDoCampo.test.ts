import { describe, expect, it } from 'vitest';
import {
  DIAS_DE_HISTORICO_NO_APARELHO,
  foraDaJanelaDoCampo,
  lancamentoForaDaJanelaDoCampo,
} from './janelaDoCampo.ts';

describe('D-995 · o campo guarda 62 dias de lançamentos', () => {
  it('o dia de hoje e o limite de 62 dias estão dentro da janela', () => {
    expect(lancamentoForaDaJanelaDoCampo('2026-12-03', '2026-12-03')).toBe(false);
    expect(lancamentoForaDaJanelaDoCampo('2026-10-02', '2026-12-03')).toBe(false);
    expect(DIAS_DE_HISTORICO_NO_APARELHO).toBe(62);
  });

  it('o primeiro dia fora da janela é recusado com o limite', () => {
    expect(lancamentoForaDaJanelaDoCampo('2026-10-01', '2026-12-03')).toBe(true);
    expect(foraDaJanelaDoCampo('2026-10-01', '2026-12-03')).toEqual({
      codigo: 'fora_da_janela_do_campo',
      limite: 62,
    });
  });

  it('um dia no futuro não é tratado como fora da janela', () => {
    expect(lancamentoForaDaJanelaDoCampo('2026-12-04', '2026-12-03')).toBe(false);
  });

  it('dia inválido não vira erro de janela', () => {
    expect(lancamentoForaDaJanelaDoCampo('ontem', '2026-12-03')).toBe(false);
    expect(foraDaJanelaDoCampo('2026-10-01', 'hoje')).toBeNull();
  });
});
