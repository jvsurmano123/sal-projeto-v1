import type { OperacaoDeAnimaisDaTelaDeRebanho } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDasComprasEVendas, operacoesDoPeriodo } from './planilhaDasComprasEVendas.ts';

const MESES = ['2026-10', '2026-11'];

const COMPRA: OperacaoDeAnimaisDaTelaDeRebanho = {
  id: 'o1',
  data: '05/10/2026',
  ano: '2026',
  mes: '2026-10',
  tipo: 'Compra',
  lote: 'Garrotes',
  cabecas: 120,
  pesoMedioKg: 210,
  precoArroba: 320,
  precoPorAnimal: 2240,
  frete: 3600,
  comissao: 1200,
  documento: 'GTA 123',
  aprovada: 'sim',
};

const ABATE_SEM_PESAGEM: OperacaoDeAnimaisDaTelaDeRebanho = {
  id: 'o2',
  data: '20/11/2026',
  ano: '2026',
  mes: '2026-11',
  tipo: 'Abate',
  lote: 'Bois',
  cabecas: 40,
  pesoMedioKg: null,
  precoArroba: null,
  precoPorAnimal: null,
  frete: null,
  comissao: null,
  documento: 'NF 9',
  aprovada: 'nao',
};

describe('E16 · D-844 · a planilha de compras e vendas sai das operações da tela, sem simulação', () => {
  it('tem as mesmas colunas da tabela da tela, com a unidade no título', () => {
    const [aba] = abasDaPlanilhaDasComprasEVendas([COMPRA], MESES, 'sim');
    expect(aba?.nome).toBe('Compras e vendas');
    expect(aba?.colunas.map((coluna) => coluna.titulo)).toEqual([
      'Data',
      'Tipo',
      'Lote',
      'Cab',
      'Peso médio (kg)',
      'R$/@',
      'R$/cab',
      'Frete (R$)',
      'Comissão (R$)',
      'Documento',
      'Situação',
    ]);
  });

  it('ordena do mês mais recente para o mais antigo, como a tela, e escreve os valores como número', () => {
    const [aba] = abasDaPlanilhaDasComprasEVendas([COMPRA, ABATE_SEM_PESAGEM], MESES, 'sim');
    expect(aba?.linhas[0]?.[0]).toBe('20/11/2026');
    expect(aba?.linhas[1]).toEqual([
      '05/10/2026',
      'Compra',
      'Garrotes',
      120,
      210,
      320,
      2240,
      3600,
      1200,
      'GTA 123',
      'Aprovada',
    ]);
  });

  it('sem base, escreve "sem pesagem" e "sem base" em vez de inventar número, e frete e comissão ficam vazios', () => {
    const [aba] = abasDaPlanilhaDasComprasEVendas([ABATE_SEM_PESAGEM], MESES, 'sim');
    expect(aba?.linhas[0]).toEqual([
      '20/11/2026',
      'Abate',
      'Bois',
      40,
      'sem pesagem',
      'sem base',
      'sem base',
      null,
      null,
      'NF 9',
      'Aguardando aprovação',
    ]);
  });

  it('D-054 · quem não vê R$ recebe a planilha sem preço, frete e comissão', () => {
    const [aba] = abasDaPlanilhaDasComprasEVendas([COMPRA], MESES, 'nao');
    expect(aba?.colunas.map((coluna) => coluna.titulo)).toEqual([
      'Data',
      'Tipo',
      'Lote',
      'Cab',
      'Peso médio (kg)',
      'Documento',
      'Situação',
    ]);
    expect(aba?.linhas[0]).toEqual(['05/10/2026', 'Compra', 'Garrotes', 120, 210, 'GTA 123', 'Aprovada']);
  });

  it('o período escolhido filtra as operações que vão para a planilha', () => {
    const doAnoPassado = { ...COMPRA, id: 'o0', ano: '2025', data: '05/10/2025' };
    expect(operacoesDoPeriodo([COMPRA, doAnoPassado], '2025').map((item) => item.id)).toEqual(['o0']);
    expect(operacoesDoPeriodo([COMPRA, doAnoPassado], null).map((item) => item.id)).toEqual(['o1', 'o0']);
  });
});
