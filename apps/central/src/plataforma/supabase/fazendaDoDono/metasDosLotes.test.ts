import { describe, expect, it } from 'vitest';
import type { LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';
import { diasDoPeriodoDe, metasDosLotes } from './metasDosLotes.ts';

const BASE: LinhasDasDistribuicoes = {
  fuso: 'America/Cuiaba',
  agora: Date.parse('2026-12-01T12:00:00Z'),
  inicio: '2026-11-01',
  fim: '2026-11-30',
  eventos: [],
  eventosDoRebanho: [],
  cochos: [],
  pastos: [],
  retiros: [],
  pesos: [],
  nomes: [],
  lotes: [{ id: 'l1', nome: 'Vacas', situacao: 'ativo', criado_em: '2025-01-01T12:00:00Z' }],
  composicoes: [
    { lote_id: 'l1', categoria_id: 'k1', cabecas: 120 },
    { lote_id: 'l1', categoria_id: 'k2', cabecas: 30 },
  ],
  suplementos: [{ id: 's1', consumo_referencia_g: 350 }],
  panPublicados: [{ ano: 2026, versao_publicada_id: 'v1' }],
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

  it('com o suplemento trocado no meio, a meta é a do primeiro lançamento do período', () => {
    const semPan = { ...BASE, panItens: [] };
    const metas = metasDosLotes(semPan, [
      { loteId: 'l1', metaEmGramas: 500, registradoEm: '2026-11-20T10:00:00Z' },
      { loteId: 'l1', metaEmGramas: 350, registradoEm: '2026-11-02T10:00:00Z' },
    ]);
    expect(metas['Vacas']).toEqual({ gramasPorCabeca: 350, origem: 'referencia' });
  });

  it('lote sem composição fica sem meta, e não inventa número', () => {
    const semComposicao = { ...BASE, composicoes: [] };
    expect(metasDosLotes(semComposicao, [LANCAMENTO])).toEqual({});
  });

  it('rascunho e versão antiga não entram: só a versão publicada do ano do mês', () => {
    const comRascunho = {
      ...BASE,
      panItens: [
        ...BASE.panItens,
        { documento_versao_id: 'rascunho', categoria_id: 'k1', mes: 11, g_cab_dia: 999 },
        { documento_versao_id: 'v0-antiga', categoria_id: 'k1', mes: 11, g_cab_dia: 888 },
      ],
    };
    const metas = metasDosLotes(comRascunho, [LANCAMENTO]);
    expect(metas['Vacas']?.gramasPorCabeca).toBeCloseTo((120 * 400 + 30 * 100) / 150, 5);
  });

  it('com duas versões publicadas, vale a do ano de cada mês', () => {
    const doisAnos = {
      ...BASE,
      inicio: '2026-12-20',
      fim: '2027-01-10',
      panPublicados: [
        { ano: 2026, versao_publicada_id: 'v2026' },
        { ano: 2027, versao_publicada_id: 'v2027' },
      ],
      panItens: [
        { documento_versao_id: 'v2026', categoria_id: 'k1', mes: 12, g_cab_dia: 400 },
        { documento_versao_id: 'v2026', categoria_id: 'k2', mes: 12, g_cab_dia: 100 },
        { documento_versao_id: 'v2027', categoria_id: 'k1', mes: 1, g_cab_dia: 200 },
        { documento_versao_id: 'v2027', categoria_id: 'k2', mes: 1, g_cab_dia: 100 },
      ],
    };
    const metas = metasDosLotes(doisAnos, [LANCAMENTO]);
    expect(metas['Vacas']?.origem).toBe('pan');
    expect(metas['Vacas']?.gramasPorCabeca).toBeCloseTo(
      ((120 * 400 + 30 * 100) / 150) * (12 / 22) + ((120 * 200 + 30 * 100) / 150) * (10 / 22),
      5,
    );
  });

  it('categoria com item e g_cab_dia nulo conta como 0 g e mantém as cabeças', () => {
    const semGramas = {
      ...BASE,
      panItens: [
        { documento_versao_id: 'v1', categoria_id: 'k1', mes: 11, g_cab_dia: 400 },
        { documento_versao_id: 'v1', categoria_id: 'k2', mes: 11, g_cab_dia: null },
      ],
    };
    const metas = metasDosLotes(semGramas, [LANCAMENTO]);
    expect(metas['Vacas']?.gramasPorCabeca).toBeCloseTo((120 * 400) / 150, 5);
  });

  it('os dias são os do período exportado, não 30 fixos', () => {
    expect(diasDoPeriodoDe(BASE)).toBe(30);
    expect(diasDoPeriodoDe({ ...BASE, inicio: '2026-11-15', fim: '2026-11-20' })).toBe(6);
    expect(diasDoPeriodoDe({ ...BASE, inicio: '2026-12-01', fim: '2026-12-01' })).toBe(1);
  });
});
