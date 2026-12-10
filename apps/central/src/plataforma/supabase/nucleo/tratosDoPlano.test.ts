import { describe, expect, it } from 'vitest';
import { operacaoDaTela, planoDeTratosDoLido, type LidoDosTratos, type OperacaoLida } from './tratosDoPlano.ts';

const CALAGEM: OperacaoLida = {
  id: 'op-1',
  nome: 'Calagem dez/26',
  insumoId: 'insumo-calcario',
  doseKgHa: 1200,
  mes: 10,
  pastos: [
    { pastoId: 'p1', areaHa: 48.5 },
    { pastoId: 'p2', areaHa: 20 },
  ],
};

const SO_BAIXADA: OperacaoLida = { ...CALAGEM, pastos: [{ pastoId: 'p2', areaHa: 20 }] };
const SO_MANGUEIRO: OperacaoLida = { ...CALAGEM, pastos: [{ pastoId: 'p1', areaHa: 48.5 }] };

const BASE: LidoDosTratos = {
  ano: 2027,
  mesAtual: 12,
  revisao: null,
  versaoPublicada: 2,
  vigenteDesde: '2026-11-30',
  emRascunho: 'nao',
  operacoes: [CALAGEM],
  insumos: [{ id: 'insumo-calcario', nome: 'Calcário', unidade: 'kg' }],
  pastos: [
    { id: 'p1', nome: 'Mangueiro', areaHa: 48.5 },
    { id: 'p2', nome: 'Baixada', areaHa: 20 },
  ],
  autores: new Map([['u1', 'Ana Prado']]),
  eventos: [
    { operacaoId: 'op-1', pastoId: 'p1', diaFato: '2026-10-12', autorId: 'u1', areaFeitaHa: 20, quantidadeKg: 24000 },
    { operacaoId: 'op-1', pastoId: 'p1', diaFato: '2026-10-20', autorId: 'u1', areaFeitaHa: 28.5, quantidadeKg: 34200 },
  ],
};

describe('plano de tratos lido do banco (T-233)', () => {
  it('monta a operação com produto, mês abreviado e a área planejada', () => {
    const operacao = operacaoDaTela(CALAGEM, BASE);
    expect(operacao).toMatchObject({
      id: 'op-1',
      nome: 'Calagem dez/26',
      produto: 'Calcário · 1200 kg/ha',
      mes: 'out',
      mesNumero: 10,
      insumoId: 'insumo-calcario',
      doseKgHa: 1200,
      pastos: 2,
      areaPlanejadaHa: 68.5,
      quantidadePlanejada: 82200,
      unidade: 'kg',
      atrasada: 'sim',
    });
    expect(operacao.pastosDoPlano).toEqual([
      { pastoId: 'p1', nome: 'Mangueiro', areaHa: 48.5 },
      { pastoId: 'p2', nome: 'Baixada', areaHa: 20 },
    ]);
  });

  it('agrega os lançamentos de campo por pasto, com a data e o autor do último', () => {
    const operacao = operacaoDaTela(CALAGEM, BASE);
    expect(operacao.execucoes).toEqual([
      {
        pasto: 'Mangueiro',
        data: '20/10',
        areaFeitaHa: 48.5,
        areaDoPastoHa: 48.5,
        quantidade: 58200,
        lancadoPor: 'Ana Prado',
      },
      {
        pasto: 'Baixada',
        data: null,
        areaFeitaHa: 0,
        areaDoPastoHa: 20,
        quantidade: null,
        lancadoPor: null,
      },
    ]);
  });

  it('marca atrasada quando o mês da operação já passou na safra', () => {
    expect(operacaoDaTela(SO_MANGUEIRO, { ...BASE, mesAtual: 11 }).atrasada).toBe('nao');
    expect(operacaoDaTela(SO_BAIXADA, { ...BASE, mesAtual: 11 }).atrasada).toBe('sim');
  });

  it('não marca atrasada no próprio mês da operação', () => {
    expect(operacaoDaTela(SO_BAIXADA, { ...BASE, mesAtual: 10 }).atrasada).toBe('nao');
  });

  it('monta a tela com a safra do plano e a vigência da versão publicada', () => {
    const plano = planoDeTratosDoLido(BASE);
    expect(plano).toMatchObject({
      safra: 'Safra 2026/27',
      ano: 2027,
      mesAtual: 12,
      revisao: null,
      emRascunho: 'nao',
      plano: { titulo: 'Plano de tratos 2026/27', versao: 2, vigencia: 'vigente desde 30/11' },
    });
    expect(plano.operacoes).toHaveLength(1);
    expect(plano.insumos).toEqual([{ id: 'insumo-calcario', nome: 'Calcário', unidade: 'kg' }]);
  });

  it('sem versão publicada, a versão é zero e não há vigência', () => {
    const plano = planoDeTratosDoLido({ ...BASE, versaoPublicada: 0, vigenteDesde: null });
    expect(plano.plano).toMatchObject({ versao: 0, vigencia: 'ainda sem versão publicada' });
  });
});

describe('D-117 · o leitor entrega os tratos planejados como fonte de consumo da projeção (E5.3)', () => {
  it('cada operação traz insumo, dose e o quilo planejado por área', () => {
    const consumo = planoDeTratosDoLido(BASE).operacoes.map((operacao) => ({
      insumoId: operacao.insumoId,
      kg: operacao.doseKgHa * operacao.areaPlanejadaHa,
    }));

    expect(consumo).toEqual([{ insumoId: 'insumo-calcario', kg: 82200 }]);
  });
});
