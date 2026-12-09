import type { DadosDoHistoricoDeDistribuicoesDaTelaDeRotina } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDaRotina, nomeDaPlanilhaDaRotina } from './planilhaDoHistoricoDaRotina.ts';

const DADOS: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina = {
  periodo: '01/11 a 30/11',
  retiros: ['Sede', 'Retiro Novo'],
  kgPorSaco: 25,
  sacosNoPeriodo: 214,
  lancamentosNoFiltro: 4,
  pastosNoTotal: 24,
  pastosSemDistribuicao: ['Pasto 22', 'Brejão'],
  atualizadoHaMinutos: 3,
  lancamentos: [
    {
      id: 'a',
      data: '28/11 06:40',
      retiro: 'Sede',
      pasto: 'Pasto 01',
      noMapa: 'sim',
      sacosAntes: 2,
      sacosAdicionados: 12,
      reservatorio: 'Cheio',
      qualidade: 'boa',
      envio: 'enviado',
    },
    {
      id: 'b',
      data: '29/11 06:50',
      retiro: 'Retiro Novo',
      pasto: 'Pasto 07',
      noMapa: 'nao',
      sacosAntes: null,
      sacosAdicionados: 9,
      reservatorio: null,
      qualidade: 'ruim',
      envio: 'revisao',
    },
  ],
};

describe('D-210 · D-844 · a planilha do histórico de distribuições do cliente (T-265)', () => {
  it('tem as abas do app atual: resumo, lançamentos, desvios e uma por retiro', () => {
    expect(abasDaPlanilhaDaRotina(DADOS).map((aba) => aba.nome)).toEqual([
      'Resumo',
      'Lançamentos',
      'Desvios',
      'Sede',
      'Retiro Novo',
    ]);
  });

  it('a aba de lançamentos mantém as colunas e as linhas do filtro, sem célula inventada', () => {
    const lancamentos = abasDaPlanilhaDaRotina(DADOS).find((aba) => aba.nome === 'Lançamentos');
    expect(lancamentos?.colunas.map((coluna) => coluna.titulo)).toEqual([
      'Data',
      'Retiro',
      'Pasto',
      'Sacos antes',
      'Sacos adicionados',
      'Reservatório',
      'Qualidade',
      'No mapa',
      'Envio',
    ]);
    expect(lancamentos?.linhas).toEqual([
      ['28/11 06:40', 'Sede', 'Pasto 01', 2, 12, 'Cheio', 'Boa', 'Sim', 'Enviado'],
      ['29/11 06:50', 'Retiro Novo', 'Pasto 07', null, 9, null, 'Ruim', 'Não', 'Em revisão'],
    ]);
  });

  it('a aba de desvios só traz sobra, cocho ruim, fora do mapa e envio em revisão', () => {
    const desvios = abasDaPlanilhaDaRotina(DADOS).find((aba) => aba.nome === 'Desvios');
    expect(desvios?.linhas).toEqual([
      ['28/11 06:40', 'Sede', 'Pasto 01', 12, 'Sobra no cocho antes do abastecimento'],
      [
        '29/11 06:50',
        'Retiro Novo',
        'Pasto 07',
        9,
        'Qualidade do cocho ruim · Lançado fora do pasto · Envio em revisão',
      ],
    ]);
  });

  it('o resumo leva os totais do período e a unidade de quilos por saco', () => {
    const resumo = abasDaPlanilhaDaRotina(DADOS)[0];
    expect(resumo?.linhas).toContainEqual(['Sacos no período', 214]);
    expect(resumo?.linhas).toContainEqual(['Quilos por saco', 25]);
    expect(resumo?.linhas).toContainEqual(['Pastos sem distribuição', 'Pasto 22, Brejão']);
  });

  it('o nome do arquivo sai do período, sem espaço nem barra', () => {
    expect(nomeDaPlanilhaDaRotina(DADOS)).toBe('distribuicoes-01-11-30-11.xlsx');
  });
});
