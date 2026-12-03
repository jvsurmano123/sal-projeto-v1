import { describe, expect, it } from 'vitest';
import { diasDaSemanaDe, diasEntre, nomeDoDia, somarDias } from './dias.ts';

describe('T-102 · dias da agenda', () => {
  it('a semana vai de segunda a domingo, também quando o dia é domingo', () => {
    const semana = diasDaSemanaDe('2026-12-02');
    expect([semana[0], semana[6]]).toEqual(['2026-11-30', '2026-12-06']);
    expect(diasDaSemanaDe('2026-12-06')).toEqual(semana);
  });

  it('soma e conta dias passando pela virada do mês', () => {
    expect(somarDias('2026-11-30', 2)).toBe('2026-12-02');
    expect(diasEntre('2026-11-30', '2026-12-02')).toBe(2);
    expect(nomeDoDia('2026-12-02')).toBe('qua');
  });
});
