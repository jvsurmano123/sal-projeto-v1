import { describe, expect, it } from 'vitest';
import {
  compraDoInsumo,
  desembolsoMensal,
  necessidadeDaDieta,
  necessidadeDoPan,
  necessidadeDoSanitario,
  necessidadeDosTratos,
  somarNecessidades,
} from './projecaoDeInsumos.ts';

const ZERO = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

function noMes(mes: number, kg: number): ReadonlyArray<number> {
  return ZERO.map((zero, indice) => (indice === mes ? kg : zero));
}

function cabecasNoAno(porMes: Readonly<Record<number, Readonly<Record<string, number>>>>) {
  return ZERO.map((_, mes) => porMes[mes] ?? {});
}

describe('E5.3 · D-117 · necessidade do PAN pelo rebanho projetado', () => {
  it('200 g/cab/dia para 100 garrotes em janeiro de 2026 dão 620 kg, repartidos 25% e 75% pela fórmula', () => {
    const necessidade = necessidadeDoPan({
      ano: 2026,
      itens: [{ categoria: 'garrote', mes: 0, gramasPorCabecaDia: 200, suplementoId: 'proteinado' }],
      cabecas: cabecasNoAno({ 0: { garrote: 100 } }),
      formulas: {
        proteinado: [
          { insumoId: 'milho', inclusao: 0.25 },
          { insumoId: 'ureia', inclusao: 0.75 },
        ],
      },
    });
    expect(necessidade).toEqual({ milho: noMes(0, 155), ureia: noMes(0, 465) });
  });

  it('sem fórmula (ou com fórmula vazia) a necessidade fica no próprio suplemento: 100 g × 50 vacas × 28 dias = 140 kg', () => {
    const necessidade = necessidadeDoPan({
      ano: 2026,
      itens: [
        { categoria: 'vaca', mes: 1, gramasPorCabecaDia: 100, suplementoId: 'mineral' },
        { categoria: 'vaca', mes: 2, gramasPorCabecaDia: 100, suplementoId: 'sal-branco' },
      ],
      cabecas: cabecasNoAno({ 1: { vaca: 50 }, 2: { vaca: 10 } }),
      formulas: { 'sal-branco': [] },
    });
    expect(necessidade).toEqual({ mineral: noMes(1, 140), 'sal-branco': noMes(2, 31) });
  });

  it('fevereiro de ano bissexto tem 29 dias: 100 g × 10 cabeças = 29 kg em 2028', () => {
    const necessidade = necessidadeDoPan({
      ano: 2028,
      itens: [{ categoria: 'bezerro', mes: 1, gramasPorCabecaDia: 100, suplementoId: 'creep' }],
      cabecas: cabecasNoAno({ 1: { bezerro: 10 } }),
      formulas: {},
    });
    expect(necessidade).toEqual({ creep: noMes(1, 29) });
  });

  it('categoria sem cabeça projetada no mês pede 0 kg, e mês fora de 0 a 11 fica fora da conta', () => {
    const necessidade = necessidadeDoPan({
      ano: 2026,
      itens: [
        { categoria: 'novilha', mes: 3, gramasPorCabecaDia: 300, suplementoId: 'mineral' },
        { categoria: 'novilha', mes: 12, gramasPorCabecaDia: 300, suplementoId: 'energetico' },
      ],
      cabecas: cabecasNoAno({ 3: { vaca: 80 } }),
      formulas: {},
    });
    expect(necessidade).toEqual({ mineral: ZERO });
  });
});

describe('E5.3 · D-117 · necessidade da dieta planejada do confinamento', () => {
  it('fase de 25/01 a 05/02 com 2 kg/cab/dia para 10 cabeças: 7 dias em janeiro (140 kg) e 5 em fevereiro (100 kg)', () => {
    const necessidade = necessidadeDaDieta({
      ano: 2026,
      fases: [{ insumoId: 'silagem', kgPorCabecaDia: 2, cabecas: 10, inicio: '2026-01-25', fim: '2026-02-05' }],
    });
    expect(necessidade).toEqual({ silagem: [140, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
  });

  it('fase que começa no ano anterior conta só os dias do ano; fase fora do ano não entra', () => {
    const necessidade = necessidadeDaDieta({
      ano: 2026,
      fases: [
        { insumoId: 'nucleo', kgPorCabecaDia: 1, cabecas: 5, inicio: '2025-12-20', fim: '2026-01-02' },
        { insumoId: 'caroco', kgPorCabecaDia: 3, cabecas: 20, inicio: '2025-06-01', fim: '2025-08-31' },
      ],
    });
    expect(necessidade).toEqual({ nucleo: noMes(0, 10) });
  });
});

describe('E5.3 · D-117 · necessidade dos tratos culturais', () => {
  it('150 kg/ha em 20 ha em outubro e 100 kg/ha em 10 ha em novembro', () => {
    const necessidade = necessidadeDosTratos({
      ano: 2026,
      operacoes: [
        { insumoId: 'ureia', doseKgHa: 150, areaHa: 20, mes: 9 },
        { insumoId: 'ureia', doseKgHa: 100, areaHa: 10, mes: 10 },
      ],
    });
    expect(necessidade).toEqual({ ureia: [0, 0, 0, 0, 0, 0, 0, 0, 0, 3000, 1000, 0] });
  });
});

describe('E5.3 · D-117 · necessidade do calendário sanitário', () => {
  it('kg e g viram kg pela cabeça projetada; ml e dose ficam fora da soma e são listados uma vez', () => {
    const resultado = necessidadeDoSanitario({
      ano: 2026,
      itens: [
        { insumoId: 'mineral-terapeutico', categoria: 'vaca', mes: 4, dose: 0.5, unidade: 'KG' },
        { insumoId: 'vermifugo-po', categoria: 'vaca', mes: 4, dose: 250, unidade: 'g' },
        { insumoId: 'aftosa', categoria: 'vaca', mes: 4, dose: 1, unidade: 'dose' },
        { insumoId: 'ivermectina', categoria: 'vaca', mes: 4, dose: 5, unidade: 'ml' },
        { insumoId: 'aftosa', categoria: 'garrote', mes: 10, dose: 1, unidade: 'dose' },
      ],
      cabecas: cabecasNoAno({ 4: { vaca: 40 } }),
    });
    expect(resultado).toEqual({
      necessidade: { 'mineral-terapeutico': noMes(4, 20), 'vermifugo-po': noMes(4, 10) },
      semConversao: ['aftosa', 'ivermectina'],
    });
  });
});

describe('E5.3 · D-117 · soma das fontes', () => {
  it('soma mês a mês o mesmo insumo vindo de fontes diferentes', () => {
    const soma = somarNecessidades({ milho: noMes(0, 155) }, { milho: noMes(0, 45), ureia: noMes(9, 3000) });
    expect(soma).toEqual({ milho: noMes(0, 200), ureia: noMes(9, 3000) });
  });

  it('sem fonte nenhuma, não há necessidade', () => {
    expect(somarNecessidades()).toEqual({});
  });
});

describe('E5.3 · D-116 · D-313 · data limite de compra', () => {
  it('sem saldo contado a data limite não sai: saldo inicial desconhecido', () => {
    const compra = compraDoInsumo({
      ano: 2026,
      hoje: '2026-03-10',
      saldoKg: null,
      necessidadeKg: noMes(3, 300),
      estoqueSegurancaKg: 100,
      prazoEntregaDias: 10,
    });
    expect(compra).toEqual({ situacao: 'saldo_desconhecido' });
  });

  it('saldo de 1.000 kg com 120 kg de necessidade no ano e 100 de segurança não fura', () => {
    const compra = compraDoInsumo({
      ano: 2026,
      hoje: '2026-01-15',
      saldoKg: 1000,
      necessidadeKg: [0, 0, 0, 0, 0, 0, 60, 0, 0, 0, 0, 60],
      estoqueSegurancaKg: 100,
      prazoEntregaDias: 10,
    });
    expect(compra).toEqual({ situacao: 'sem_furo' });
  });

  it('500 kg em 10/03 gastando 10 kg/dia a partir de 11/03: 290 kg no fim de março, fura em 20/04, comprar até 10/04', () => {
    const compra = compraDoInsumo({
      ano: 2026,
      hoje: '2026-03-10',
      saldoKg: 500,
      necessidadeKg: [0, 0, 310, 300, 0, 0, 0, 0, 0, 0, 0, 0],
      estoqueSegurancaKg: 100,
      prazoEntregaDias: 10,
    });
    expect(compra).toEqual({ situacao: 'compra', furaEm: '2026-04-20', comprarAte: '2026-04-10' });
  });

  it('a data limite pode já ter passado: 120 kg em 15/04 furam a segurança de 100 em 18/04, comprar até 08/04', () => {
    const compra = compraDoInsumo({
      ano: 2026,
      hoje: '2026-04-15',
      saldoKg: 120,
      necessidadeKg: noMes(3, 300),
      estoqueSegurancaKg: 100,
      prazoEntregaDias: 10,
    });
    expect(compra).toEqual({ situacao: 'compra', furaEm: '2026-04-18', comprarAte: '2026-04-08' });
  });

  it('saldo já abaixo da segurança fura hoje', () => {
    const compra = compraDoInsumo({
      ano: 2026,
      hoje: '2026-06-01',
      saldoKg: 50,
      necessidadeKg: ZERO,
      estoqueSegurancaKg: 100,
      prazoEntregaDias: 0,
    });
    expect(compra).toEqual({ situacao: 'compra', furaEm: '2026-06-01', comprarAte: '2026-06-01' });
  });

  it('hoje antes do ano projetado: o consumo começa em 01/01; 100 kg a 10 kg/dia furam em 11/01, comprar até 27/12', () => {
    const compra = compraDoInsumo({
      ano: 2026,
      hoje: '2025-12-31',
      saldoKg: 100,
      necessidadeKg: noMes(0, 310),
      estoqueSegurancaKg: 0,
      prazoEntregaDias: 15,
    });
    expect(compra).toEqual({ situacao: 'compra', furaEm: '2026-01-11', comprarAte: '2025-12-27' });
  });
});

describe('E5.3 · D-115 · D-054 · desembolso mensal', () => {
  it('quantidade × preço por kg, em centavos', () => {
    expect(desembolsoMensal([100, 0, 12.5], 1.1)).toEqual([110, 0, 13.75]);
  });

  it('sem preço não há desembolso', () => {
    expect(desembolsoMensal([100, 0, 12.5], null)).toEqual([null, null, null]);
  });
});
