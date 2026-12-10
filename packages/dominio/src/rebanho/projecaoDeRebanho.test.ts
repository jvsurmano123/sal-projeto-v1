import { describe, expect, it } from 'vitest';
import {
  indicesDoHistorico,
  projetarRebanho,
  type EventoDoHistoricoDaProjecao,
  type IndicesDaProjecao,
  type MovimentoDaProjecao,
} from './projecaoDeRebanho.ts';

const ZERADOS: IndicesDaProjecao = {
  natalidade: 0,
  mortalidadeBezerros: 0,
  mortalidadeAdultos: 0,
  desmama: 0,
  descarte: 0,
  compras: 0,
  vendas: 0,
};

const EVENTOS: ReadonlyArray<EventoDoHistoricoDaProjecao> = [
  {
    tipo: 'nascimento',
    diaFato: '2026-01-10',
    payload: {
      loteId: 'lote',
      linhas: [
        { sexo: 'femea', cabecas: 50 },
        { sexo: 'macho', cabecas: 30 },
      ],
    },
  },
  { tipo: 'morte', diaFato: '2026-02-10', payload: { cabecas: 4, categoriaId: 'bezerro_mamando' } },
  { tipo: 'morte', diaFato: '2026-02-11', payload: { cabecas: 2, categoriaId: 'vaca_com_cria' } },
  {
    tipo: 'desmama',
    diaFato: '2026-03-10',
    payload: { linhas: [{ cabecas: 70, categoriaId: 'bezerro_mamando' }] },
  },
  {
    tipo: 'venda',
    diaFato: '2026-04-10',
    payload: { linhas: [{ cabecas: 10, categoriaId: 'vaca_descarte' }] },
  },
  {
    tipo: 'compra',
    diaFato: '2026-05-10',
    payload: { linhas: [{ cabecas: 20, categoriaId: 'garrote' }] },
  },
];

describe('E5.1 · D-076 · os índices saem do histórico da fazenda', () => {
  it('calcula natalidade, mortalidade, desmama, descarte, compras e vendas do período', () => {
    const indices = indicesDoHistorico({
      eventos: EVENTOS,
      rebanhoAtual: { vaca_com_cria: 100, bezerro_mamando: 20, bezerra_mamando: 20, garrote: 50 },
    });
    expect(indices).toEqual({
      natalidade: 80,
      mortalidadeBezerros: 10,
      mortalidadeAdultos: 1.3,
      desmama: 87.5,
      descarte: 10,
      compras: 20,
      vendas: 10,
    });
  });

  it('sem histórico, os índices são zero', () => {
    expect(indicesDoHistorico({ eventos: [], rebanhoAtual: { vaca_com_cria: 100 } })).toEqual(ZERADOS);
  });

  it('não divide por zero quando não há vaca ou bezerro no rebanho', () => {
    expect(
      indicesDoHistorico({
        eventos: EVENTOS,
        rebanhoAtual: { garrote: 10 },
      }),
    ).toMatchObject({ natalidade: 0, mortalidadeBezerros: 0, descarte: 0 });
  });
});

describe('E5.1 · D-320 · D-321 · a projeção anda mês a mês e move as categorias', () => {
  it('aplica natalidade, desmama, envelhecimento e descarte no mês da decisão', () => {
    const projecao = projetarRebanho({
      rebanhoAtual: { vaca_com_cria: 100 },
      indices: { ...ZERADOS, natalidade: 80, desmama: 100, descarte: 10 },
      movimentos: [],
      mesInicial: 0,
    });
    expect(projecao.meses[0]).toMatchObject({ vaca_com_cria: 100, bezerro_mamando: 40, bezerra_mamando: 40 });
    expect(projecao.meses[2]).toMatchObject({ bezerro_desmamado: 40, bezerra_desmamada: 40, bezerro_mamando: 0 });
    expect(projecao.meses[4]).toMatchObject({
      garrote: 40,
      novilha: 40,
      vaca_com_cria: 90,
      vaca_descarte: 10,
    });
    expect(projecao.meses[11]).toMatchObject({ garrote: 40, novilha: 40, vaca_com_cria: 90, vaca_descarte: 10 });
  });

  it('soma a compra e subtrai a venda planejadas no mês do movimento', () => {
    const movimentos: ReadonlyArray<MovimentoDaProjecao> = [
      { mes: 1, tipo: 'compra', categoria: 'garrote', cabecas: 20 },
      { mes: 3, tipo: 'venda', categoria: 'vaca_com_cria', cabecas: 10 },
    ];
    const projecao = projetarRebanho({
      rebanhoAtual: { vaca_com_cria: 100 },
      indices: ZERADOS,
      movimentos,
      mesInicial: 0,
    });
    expect(projecao.meses[0]?.vaca_com_cria).toBe(100);
    expect(projecao.meses[1]).toMatchObject({ vaca_com_cria: 100, garrote: 20 });
    expect(projecao.meses[3]).toMatchObject({ vaca_com_cria: 90, garrote: 20 });
    expect(projecao.meses[4]).toMatchObject({ vaca_com_cria: 90, garrote: 0, boi_magro: 20 });
  });

  it('começa no mês atual e deixa os meses passados sem valor', () => {
    const projecao = projetarRebanho({
      rebanhoAtual: { vaca_com_cria: 100 },
      indices: { ...ZERADOS, natalidade: 80 },
      movimentos: [],
      mesInicial: 5,
    });
    expect(projecao.meses[4]).toEqual({});
    expect(projecao.meses[5]).toMatchObject({ vaca_com_cria: 100 });
    expect(projecao.meses[5]?.bezerro_mamando ?? 0).toBe(0);
  });

  it('não deixa categoria negativa quando a venda é maior que o rebanho', () => {
    const projecao = projetarRebanho({
      rebanhoAtual: { vaca_com_cria: 5 },
      indices: ZERADOS,
      movimentos: [{ mes: 0, tipo: 'venda', categoria: 'vaca_com_cria', cabecas: 30 }],
      mesInicial: 0,
    });
    expect(projecao.meses[0]?.vaca_com_cria).toBe(0);
  });
});
