import type { DadosDosSaldosDaTelaDeEstoque } from '@central/aplicacao';

export const SALDOS_DE_EXEMPLO: DadosDosSaldosDaTelaDeEstoque = {
  podeVerReais: 'sim',
  atualizadoHaMin: 12,
  meses: ['jun', 'jul', 'ago', 'set', 'out', 'nov'],
  consumo: [
    { nome: 'Núcleo Seca 80', unidade: 'kg', valores: [6200, 6800, 8100, 9900, 9300, 10200] },
    { nome: 'Ureia', unidade: 'kg', valores: [900, 950, 1000, 1150, 1200, 1300] },
  ],
  insumos: [
    { id: 'nucleo-seca-80', nome: 'Núcleo Máxima Seca 80', tipo: 'insumo', unidade: 'kg', saldo: 8400, minimo: 6000, duraDias: 24, custoMedio: 4180, custoPor: 't' },
    { id: 'ureia', nome: 'Ureia pecuária', tipo: 'insumo', unidade: 'kg', saldo: 1150, minimo: 1500, duraDias: 9, custoMedio: 3020, custoPor: 't' },
    { id: 'sal-branco', nome: 'Sal branco', tipo: 'insumo', unidade: 'kg', saldo: 12600, minimo: 5000, duraDias: 58, custoMedio: 610, custoPor: 't' },
    { id: 'milho-moido', nome: 'Milho moído', tipo: 'insumo', unidade: 'kg', saldo: 0, minimo: 8000, duraDias: null, custoMedio: 1240, custoPor: 't' },
    { id: 'farelo-soja', nome: 'Farelo de soja', tipo: 'insumo', unidade: 'kg', saldo: 3200, minimo: 2000, duraDias: 31, custoMedio: 2380, custoPor: 't' },
    { id: 'fosfato', nome: 'Fosfato bicálcico', tipo: 'insumo', unidade: 'kg', saldo: 640, minimo: 500, duraDias: 40, custoMedio: 6900, custoPor: 't' },
    { id: 'proteinado-pronto', nome: 'Proteinado 0,1% (pronto)', tipo: 'suplemento', unidade: 'sc', saldo: 412, minimo: 200, duraDias: 11, custoMedio: 98.5, custoPor: 'sc' },
    { id: 'mineral-pronto', nome: 'Mineral 80 (pronto)', tipo: 'suplemento', unidade: 'sc', saldo: 186, minimo: 150, duraDias: 16, custoMedio: 84.2, custoPor: 'sc' },
  ],
  batidas: [
    { id: 'b1', data: '28/11', suplemento: 'Proteinado 0,1%', sacos: 120, kgPorSaco: 30, custoPorT: 2955, conflito: 'nao' },
    { id: 'b2', data: '26/11', suplemento: 'Mineral 80', sacos: 80, kgPorSaco: 25, custoPorT: 3368, conflito: 'nao' },
    { id: 'b3', data: '24/11', suplemento: 'Proteinado 0,1%', sacos: 120, kgPorSaco: 30, custoPorT: 2948, conflito: 'sim' },
  ],
};
