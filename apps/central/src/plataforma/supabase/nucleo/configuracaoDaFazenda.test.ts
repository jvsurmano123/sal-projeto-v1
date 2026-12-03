import { describe, expect, it } from 'vitest';
import {
  capacidadeEmKg,
  capacidadeEmSacos,
  configuracoesDaTela,
  PESO_PADRAO_DO_SACO_KG,
  type LidoDaConfiguracao,
} from './configuracaoDaFazenda.ts';

const LIDO: LidoDaConfiguracao = {
  fazenda: 'Fazenda Boa Vista',
  pesoDoSacoKg: 30,
  capacidadeDoVeiculoKg: 6000,
  racas: [
    { nome: 'Nelore', ativo: true },
    { nome: 'Angus', ativo: false },
  ],
};

describe('configurações da fazenda lidas do banco (T-284)', () => {
  it('converte a capacidade em kg para sacos pelo peso do saco', () => {
    expect(configuracoesDaTela(LIDO)).toEqual({
      fazenda: 'Fazenda Boa Vista',
      pesoDoSacoKg: 30,
      capacidadeDoVeiculoSacos: 200,
      racas: ['Nelore'],
    });
  });

  it('sem configuração, começa com o peso padrão, capacidade zerada e pede o dono da fazenda', () => {
    expect(configuracoesDaTela({ fazenda: null, pesoDoSacoKg: null, capacidadeDoVeiculoKg: null, racas: [] })).toEqual({
      fazenda: 'Fazenda sem nome',
      pesoDoSacoKg: PESO_PADRAO_DO_SACO_KG,
      capacidadeDoVeiculoSacos: 0,
      racas: [],
    });
  });

  it('arredonda os sacos e volta para kg com uma casa decimal', () => {
    expect(capacidadeEmSacos(30, 6001)).toBe(200);
    expect(capacidadeEmKg(30.5, 7)).toBe(213.5);
  });

  it('não divide por peso inválido', () => {
    expect(capacidadeEmSacos(0, 6000)).toBe(0);
    expect(capacidadeEmSacos(30, null)).toBe(0);
  });
});
