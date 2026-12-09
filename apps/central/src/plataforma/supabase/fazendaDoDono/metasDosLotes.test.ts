import { describe, expect, it } from 'vitest';
import type { LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';
import { diasDoPeriodoDe, metasDosLotes } from './metasDosLotes.ts';

const BASE: LinhasDasDistribuicoes = {
  fuso: 'America/Cuiaba',
  agora: Date.parse('2026-12-01T12:00:00Z'),
  inicio: '2026-11-01',
  fim: '2026-11-30',
  eventos: [],
  cochos: [],
  pastos: [],
  retiros: [],
  pesos: [],
  nomes: [],
  lotes: [{ id: 'l1', nome: 'Vacas' }],
  composicoes: [
    { lote_id: 'l1', categoria_id: 'k1', cabecas: 120 },
    { lote_id: 'l1', categoria_id: 'k2', cabecas: 30 },
  ],
  suplementos: [{ id: 's1', consumo_referencia_g: 350 }],
  panPublicados: [{ versao_publicada_id: 'v1' }],
  panItens: [
    { documento_versao_id: 'v1', categoria_id: 'k1', mes: 11, g_cab_dia: 400 },
    { documento_versao_id: 'v1', categoria_id: 'k2', mes: 11, g_cab_dia: 100 },
  ],
  panRebanho: [],
};

const LANCAMENTO = { loteId: 'l1', metaEmGramas: 350 };

describe('D-844 · a meta do DESVIOS vem do PAN do lote no mês', () => {
  it('pondera as categorias do lote pelas cabeças e usa o mês do período', () => {
    const metas = metasDosLotes(BASE, [LANCAMENTO]);
    expect(metas['Vacas']?.origem).toBe('pan');
    expect(metas['Vacas']?.gramasPorCabeca).toBeCloseTo((120 * 400 + 30 * 100) / 150, 5);
  });

  it('sem PAN no mês, cai na reserva da fazenda e marca como referência', () => {
    const semPan = { ...BASE, panItens: [] };
    const metas = metasDosLotes(semPan, [LANCAMENTO]);
    expect(metas['Vacas']).toEqual({ gramasPorCabeca: 350, origem: 'referencia' });
  });

  it('lote sem composição fica sem meta, e não inventa número', () => {
    const semComposicao = { ...BASE, composicoes: [] };
    expect(metasDosLotes(semComposicao, [LANCAMENTO])).toEqual({});
  });

  it('os dias são os do período exportado, não 30 fixos', () => {
    expect(diasDoPeriodoDe(BASE)).toBe(30);
    expect(diasDoPeriodoDe({ ...BASE, inicio: '2026-11-15', fim: '2026-11-20' })).toBe(6);
    expect(diasDoPeriodoDe({ ...BASE, inicio: '2026-12-01', fim: '2026-12-01' })).toBe(1);
  });
});
