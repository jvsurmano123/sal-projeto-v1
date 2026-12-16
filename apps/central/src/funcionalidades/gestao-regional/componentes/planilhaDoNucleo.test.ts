import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDoNucleo } from './planilhaDoNucleo.ts';
import type { NucleoDaRegiaoDeExemplo } from '../tipos.ts';

const LINHA = { id: 'n1', nome: 'Núcleo Recria 40', detalhe: '3 clientes', toneladas: [4, 6] };

const NUCLEO: NucleoDaRegiaoDeExemplo = {
  origem: 'banco',
  regiao: 'Região X',
  janela: 'dez 2026 a jan 2027',
  meses: ['dez', 'jan'],
  epocas: ['aguas', 'seca'],
  clientesSemPlano: 2,
  agrupamentos: {
    nucleo: [LINHA, { ...LINHA, id: 'n2', nome: 'Proteinado Seca', toneladas: [0, 1.5] }],
    consultor: [{ ...LINHA, id: 'c1', nome: 'Consultora A' }],
    cliente: [],
    regiao: [{ ...LINHA, id: 'r1', nome: 'Região X' }],
  },
};

describe('T-302 · planilha da previsão de núcleo', () => {
  it('tem o resumo e uma aba por agrupamento, com o total de cada linha e do mês', () => {
    const abas = abasDaPlanilhaDoNucleo(NUCLEO);
    expect(abas.map(({ nome }) => nome)).toEqual([
      'Resumo',
      'Por núcleo',
      'Por consultor',
      'Por cliente',
      'Por região',
    ]);
    const porNucleo = abas[1];
    expect(porNucleo?.colunas.map(({ titulo }) => titulo)).toEqual([
      'Núcleo',
      'Detalhe',
      'dez (t)',
      'jan (t)',
      'Total (t)',
    ]);
    expect(porNucleo?.linhas).toEqual([
      ['Núcleo Recria 40', '3 clientes', 4, 6, 10],
      ['Proteinado Seca', '3 clientes', 0, 1.5, 1.5],
      ['Total', '', 4, 7.5, 11.5],
    ]);
  });

  it('agrupamento vazio sai só com o total zerado e o resumo diz que clientes sem plano não somam', () => {
    const abas = abasDaPlanilhaDoNucleo(NUCLEO);
    expect(abas[3]?.linhas).toEqual([['Total', '', 0, 0, 0]]);
    expect(abas[0]?.linhas).toContainEqual(['Clientes sem plano (não somam)', 2]);
    expect(abas[0]?.linhas).toContainEqual(['Época de jan', 'seca']);
  });
});
