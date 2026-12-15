import { describe, expect, it } from 'vitest';
import {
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
  it('E8 · lê a capacidade em kg, a mesma unidade do banco e da tela do dono', () => {
    expect(configuracoesDaTela(LIDO)).toEqual({
      fazenda: 'Fazenda Boa Vista',
      pesoDoSacoKg: 30,
      capacidadeDoVeiculoKg: 6000,
      racas: ['Nelore'],
    });
  });

  it('sem configuração, começa com o peso padrão e a capacidade vazia, sem inventar número', () => {
    expect(configuracoesDaTela({ fazenda: null, pesoDoSacoKg: null, capacidadeDoVeiculoKg: null, racas: [] })).toEqual({
      fazenda: 'Fazenda sem nome',
      pesoDoSacoKg: PESO_PADRAO_DO_SACO_KG,
      capacidadeDoVeiculoKg: null,
      racas: [],
    });
  });
});
