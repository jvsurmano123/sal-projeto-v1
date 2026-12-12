import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDaCarteira } from './planilhaDaCarteira.ts';
import type { CarteiraDaRegiaoDeExemplo, ClienteDaRegiao } from '../tipos.ts';

const CRITICO: ClienteDaRegiao = {
  id: 'c1',
  nome: 'Cliente A',
  fazendas: 2,
  cabecas: 1500,
  responsavel: 'Consultora A',
  saude: 48,
  faixa: 'danger',
  foraDaMeta: [
    { area: 'Pasto', faixa: 'danger' },
    { area: 'Sanitário', faixa: 'warning' },
  ],
  nps: 5,
  renovacaoDia: '2027-01-15',
  renovacaoNota: 'renova em 36 dias',
  renovacaoTom: 'danger',
  implantacao: '',
  semConsultor: false,
};

const SEM_BASE: ClienteDaRegiao = {
  ...CRITICO,
  id: 'c2',
  nome: 'Cliente B',
  saude: null,
  faixa: 'sem_base',
  foraDaMeta: [],
  nps: null,
  renovacaoDia: null,
  renovacaoNota: '',
  renovacaoTom: 'neutro',
  implantacao: 'em implantação',
};

const CARTEIRA: CarteiraDaRegiaoDeExemplo = {
  origem: 'banco',
  regiao: 'Região X',
  totalDeClientes: 2,
  notaMedia: null,
  naMeta: 0,
  atencao: 0,
  critico: 1,
  emImplantacao: 1,
  clientes: [CRITICO, SEM_BASE],
};

describe('T-301 · D-210 · planilha da carteira da região', () => {
  it('leva saúde, faixa em palavra, áreas por faixa e a renovação em dd/mm/aaaa', () => {
    const [aba] = abasDaPlanilhaDaCarteira(CARTEIRA, 'todos');
    expect(aba?.colunas.map(({ titulo }) => titulo)).toEqual([
      'Cliente',
      'Fazendas',
      'Cabeças',
      'Responsável',
      'Saúde',
      'Faixa',
      'Áreas em Crítico',
      'Áreas em Atenção',
      'Implantação',
      'NPS',
      'Renovação',
      'Nota da renovação',
    ]);
    expect(aba?.linhas[0]).toEqual([
      'Cliente A',
      2,
      1500,
      'Consultora A',
      48,
      'Crítico',
      'Pasto',
      'Sanitário',
      '',
      5,
      '15/01/2027',
      'renova em 36 dias',
    ]);
  });

  it('sem nota, NPS ou data de renovação sai "sem base"', () => {
    const [aba] = abasDaPlanilhaDaCarteira(CARTEIRA, 'todos');
    const linha = aba?.linhas[1];
    expect([linha?.[4], linha?.[5], linha?.[9], linha?.[10]]).toEqual(['sem base', 'Sem base', 'sem base', 'sem base']);
  });

  it('exporta só os clientes do filtro escolhido e registra o filtro', () => {
    const [aba, filtro] = abasDaPlanilhaDaCarteira(CARTEIRA, 'criticos');
    expect(aba?.linhas.map((linha) => linha[0])).toEqual(['Cliente A']);
    expect(filtro?.linhas).toContainEqual(['Filtro aplicado', 'Crítico e atenção']);
  });
});
