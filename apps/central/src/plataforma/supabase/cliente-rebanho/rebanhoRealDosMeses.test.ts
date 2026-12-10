import { describe, expect, it } from 'vitest';
import { reaisDosMeses } from './rebanhoRealDosMeses.ts';

const LOTE = '00000000-0000-4000-8000-000000000001';

describe('E5.1 · D-320 · o real de cada mês vem do rebanho da época, não do plano', () => {
  it('meses passados usam a média de animais-dia, o mês atual usa o rebanho de hoje e o futuro fica sem real', () => {
    const reais = reaisDosMeses({
      lotes: [{ id: LOTE, cabecasAtuais: 70, criadoEm: '2025-01-01' }],
      eventos: [
        {
          id: '00000000-0000-4000-8000-0000000000e1',
          tipo: 'morte',
          diaFato: '2026-06-15',
          payload: { loteId: LOTE, cabecas: 30 },
        },
      ],
      ano: 2026,
      mesAtual: 8,
      cabecasAtuais: 70,
    });
    expect(reais).toEqual([100, 100, 100, 100, 100, 85, 70, 70, 70, null, null, null]);
  });

  it('lote criado no meio do ano deixa os meses anteriores sem base', () => {
    const reais = reaisDosMeses({
      lotes: [{ id: LOTE, cabecasAtuais: 40, criadoEm: '2026-03-01' }],
      eventos: [],
      ano: 2026,
      mesAtual: 3,
      cabecasAtuais: 40,
    });
    expect(reais.slice(0, 4)).toEqual([null, null, 40, 40]);
  });

  it('sem rebanho hoje, o mês atual também fica sem base', () => {
    const reais = reaisDosMeses({ lotes: [], eventos: [], ano: 2026, mesAtual: 0, cabecasAtuais: 0 });
    expect(reais.every((real) => real === null)).toBe(true);
  });
});
