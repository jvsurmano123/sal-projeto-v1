import { describe, expect, it } from 'vitest';
import { calcularInsumos, mesesProjetados, montarNecessidades } from './necessidadesDaProjecao.ts';

const MESES = mesesProjetados('2026-12-04');

function necessidadeDeTeste() {
  return montarNecessidades({
    itens: [{ categoria_id: 'vaca', mes: 12, g_cab_dia: 100, suplemento_id: 's1' }],
    rebanho: [{ categoria_id: 'vaca', mes: 12, cabecas: 100 }],
    suplementos: [{ suplemento_id: 's1', peso_saco_kg: 30, suplemento: { nome: 'Núcleo' } }],
    saldos: [],
    custos: [{ suplemento_id: 's1', custo_kg: 4 }],
    nomesDasCategorias: new Map([['vaca', 'Vaca']]),
    meses: MESES,
  });
}

describe('T-251 · projeção de insumos a partir do PAN publicado (D-115)', () => {
  it('multiplica g/cab/dia pelas cabeças planejadas e pelos dias do mês', () => {
    const [necessidade] = necessidadeDeTeste();
    expect(necessidade?.porMes[0]).toBe(310);
    expect(necessidade?.calculo).toEqual([{ categoria: 'Vaca', cabecas: 100, gramasPorCabecaDia: 100, kg: 310 }]);
    expect(necessidade?.precoPorT).toBe(4000);
  });

  it('sem saldo, a compra cai antes do mês que precisa e sai em perigo', () => {
    const [insumo] = calcularInsumos({
      necessidades: necessidadeDeTeste(),
      meses: MESES,
      hojeIso: '2026-12-04',
      prazoDias: 15,
    });
    expect(insumo?.saldoHojeKg).toBe(0);
    expect(insumo?.necessidadeKg[0]).toBe(310);
    expect(insumo?.compra.detalhe).toBe('310 kg');
    expect(insumo?.compra.situacao).toBe('danger');
  });

  it('saldo que cobre a janela mantém o insumo na lista sem compra urgente', () => {
    const necessidade = necessidadeDeTeste()[0];
    if (necessidade === undefined) throw new Error('necessidade de teste ausente');
    const [insumo] = calcularInsumos({
      necessidades: [{ ...necessidade, saldoKg: 100_000 }],
      meses: MESES,
      hojeIso: '2026-12-04',
      prazoDias: 15,
    });
    expect(insumo?.compra.detalhe).toBe('saldo cobre a janela');
    expect(insumo?.compra.situacao).toBe('ok');
  });

  it('sem PAN, a tela fica sem insumos e o leitor devolve lista vazia', () => {
    expect(calcularInsumos({ necessidades: [], meses: MESES, hojeIso: '2026-12-04', prazoDias: 15 })).toEqual([]);
  });
});
