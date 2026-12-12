import { describe, expect, it } from 'vitest';
import {
  abatesEARROBAS,
  agregarRebanho,
  alvoDoPan,
  chuvaDosEventos,
  consumoDasDistribuicoes,
  gmdDasPesagens,
  mortalidadeDosEventos,
} from './agregadosDoPbc.ts';

function distribuicao(loteId: string, suplementoId: string, sacos: number) {
  return { tipo: 'distribuicao', dia_fato: '2026-12-01', payload: { loteId, suplementoId, sacos } };
}

describe('T-200 · PBC lê o rebanho e os eventos da fazenda (D-043)', () => {
  it('soma cabeças, UA e categorias sem inventar peso', () => {
    const rebanho = agregarRebanho(
      [
        {
          nome: 'L-1',
          composicao: [
            { categoria: 'vaca_com_cria', cabecas: 10, pesoMedio: { quilos: 450, origem: 'pesagem' } },
            { categoria: 'garrote', cabecas: 5 },
          ],
        },
      ],
      new Map([['vaca_com_cria', 'Vaca com cria']]),
    );
    expect(rebanho.cabecas).toBe(15);
    expect(rebanho.ua).toBe(10);
    expect(rebanho.semPesagem).toBe(1);
    expect(rebanho.categorias).toEqual([
      { nome: 'Vaca com cria', cabecas: 10 },
      { nome: 'garrote', cabecas: 5 },
    ]);
  });

  it('converte sacos distribuídos em g/cab/dia pela cabeça de hoje', () => {
    const consumo = consumoDasDistribuicoes({
      eventos: [distribuicao('l1', 's1', 2), distribuicao('l2', 's1', 1)],
      pesoDoSacoPorSuplemento: new Map([['s1', 25]]),
      cabecasPorLote: new Map([
        ['l1', 100],
        ['l2', 50],
      ]),
      pesoPadraoDoSaco: 30,
    });
    expect(consumo?.kg).toBe(75);
    expect(consumo?.cabecasDia).toBe(4500);
    expect(consumo?.gramasPorCabecaDia).toBeCloseTo(16.67, 1);
  });

  it('sem distribuição no período, não devolve consumo', () => {
    expect(
      consumoDasDistribuicoes({
        eventos: [],
        pesoDoSacoPorSuplemento: new Map(),
        cabecasPorLote: new Map(),
        pesoPadraoDoSaco: 30,
      }),
    ).toBeNull();
  });

  it('pondera o alvo do PAN pelas cabeças planejadas por categoria', () => {
    const alvo = alvoDoPan(
      [
        { categoria_id: 'vaca', g_cab_dia: 100 },
        { categoria_id: 'garrote', g_cab_dia: 200 },
      ],
      [
        { categoria_id: 'vaca', cabecas: 100 },
        { categoria_id: 'garrote', cabecas: 100 },
      ],
    );
    expect(alvo).toEqual({ gramasPorCabecaDia: 150, cabecas: 200 });
  });

  it('mortalidade usa as mortes registradas em 12 meses sobre o rebanho de hoje', () => {
    const mortes = [
      { tipo: 'morte', dia_fato: '2026-10-01', payload: { loteId: 'l1', cabecas: 2 } },
      { tipo: 'morte', dia_fato: '2026-11-01', payload: { loteId: 'l1', cabecas: 3 } },
    ];
    expect(mortalidadeDosEventos(mortes, 995)).toEqual({ valor: 0.5, base: 1000 });
    expect(mortalidadeDosEventos([], 1000)).toBeNull();
  });

  it('GMD compara a primeira e a última pesagem do lote', () => {
    const gmd = gmdDasPesagens([
      {
        tipo: 'pesagem',
        dia_fato: '2026-10-01',
        payload: { loteId: 'l1', linhas: [{ pesoMedioKg: 300, animaisPesados: 10 }] },
      },
      {
        tipo: 'pesagem',
        dia_fato: '2026-11-30',
        payload: { loteId: 'l1', linhas: [{ pesoMedioKg: 330, animaisPesados: 10 }] },
      },
    ]);
    expect(gmd).toBeCloseTo(0.5, 2);
    expect(gmdDasPesagens([])).toBeNull();
  });

  it('abates contam cabeças e arrobas pela carcaça informada', () => {
    const producao = abatesEARROBAS([
      {
        tipo: 'abate',
        dia_fato: '2026-11-01',
        payload: { linhas: [{ cabecas: 10 }, { cabecas: 5 }], pesoCarcacaKg: 2700 },
      },
    ]);
    expect(producao).toEqual({ abates: 15, arrobas: 180 });
  });

  it('chuva soma o ano e compara com a média dos anos anteriores', () => {
    const leituras = (mes: string, mm: number, ano = '2026') => ({
      tipo: 'chuva',
      dia_fato: `${ano}-${mes}-10`,
      payload: { leituras: [{ pluviometroId: 'p1', milimetros: mm }] },
    });
    const chuva = chuvaDosEventos([leituras('01', 100), leituras('02', 50, '2025'), leituras('02', 80, '2026')], 2026);
    expect(chuva).toEqual({ mm: 180, media: 50 });
    expect(chuvaDosEventos([], 2026)).toBeNull();
  });
});
