import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDaFazenda, nomeDaPlanilhaDaFazenda } from './planilhaDoHistoricoDaFazenda.ts';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';

const LANCAMENTO: DistribuicaoLancada = {
  id: 'e1',
  dia: '28/11 06:40',
  pasto: 'Pasto 01',
  retiro: 'Sede',
  sacos: 12,
  cocho: 'boa',
  sobraAntes: 'nao',
  local: 'GPS ± 8 m',
  localAlerta: 'nao',
  lancadoPor: 'Joaquim',
  envio: 'enviado',
};

const HISTORICO: HistoricoDeDistribuicoes = {
  periodo: '01/11 a 30/11',
  retiros: ['Sede', 'Retiro Novo'],
  pastosAtendidos: 3,
  pastosTotal: 5,
  pastosSemDistribuicao: ['Pasto 22'],
  pesoDoSacoKg: 25,
  atualizadoAs: '07:12',
  totalDeLancamentos: 3,
  totalDeSacos: 30,
  lancamentosPorDia: '1,0 por dia',
  lancamentosComCochoRuim: 1,
  lancamentos: [
    LANCAMENTO,
    {
      ...LANCAMENTO,
      id: 'e2',
      retiro: 'Retiro Novo',
      pasto: 'Pasto 07',
      sacos: 9,
      cocho: 'ruim',
      sobraAntes: 'sim',
      local: 'sem local',
      localAlerta: 'sim',
      lancadoPor: 'Valdir',
      envio: 'aguardando',
    },
    { ...LANCAMENTO, id: 'e3', dia: '29/11 06:50', sacos: 9, lancadoPor: 'Edson' },
  ],
};

describe('D-210 · D-844 · D-958 · a planilha do histórico de distribuições da fazenda', () => {
  it('tem as abas do app atual: resumo, lançamentos, desvios e uma por retiro', () => {
    expect(abasDaPlanilhaDaFazenda(HISTORICO).map((aba) => aba.nome)).toEqual([
      'Resumo',
      'Lançamentos',
      'Desvios',
      'Sede',
      'Retiro Novo',
    ]);
  });

  it('a aba de lançamentos tem as colunas e as linhas do filtro, uma linha por lançamento', () => {
    const lancamentos = abasDaPlanilhaDaFazenda(HISTORICO).find((aba) => aba.nome === 'Lançamentos');
    expect(lancamentos?.colunas.map((coluna) => coluna.titulo)).toEqual([
      'Dia',
      'Retiro',
      'Pasto',
      'Sacos',
      'Cocho',
      'Sobra antes',
      'Local',
      'Lançado por',
      'Envio',
    ]);
    expect(lancamentos?.linhas).toHaveLength(HISTORICO.lancamentos.length);
    expect(lancamentos?.linhas[0]).toEqual([
      '28/11 06:40',
      'Sede',
      'Pasto 01',
      12,
      'Boa',
      'Cocho vazio',
      'GPS ± 8 m',
      'Joaquim',
      'Enviado',
    ]);
    expect(lancamentos?.linhas[1]?.[5]).toBe('Sobra no cocho');
    expect(lancamentos?.linhas[1]?.[8]).toBe('Aguardando');
  });

  it('a aba de desvios traz só quem fugiu da instrução, com o motivo escrito', () => {
    const desvios = abasDaPlanilhaDaFazenda(HISTORICO).find((aba) => aba.nome === 'Desvios');
    expect(desvios?.linhas).toHaveLength(1);
    expect(desvios?.linhas[0]?.[5]).toBe(
      'Qualidade do cocho ruim · Sobra no cocho antes do abastecimento · Lançado fora do pasto',
    );
  });

  it('a aba por retiro separa as linhas do retiro e resume os totais no resumo', () => {
    const abas = abasDaPlanilhaDaFazenda(HISTORICO);
    expect(abas.find((aba) => aba.nome === 'Sede')?.linhas).toHaveLength(2);
    expect(abas.find((aba) => aba.nome === 'Retiro Novo')?.linhas).toHaveLength(1);
    const resumo = abas[0];
    expect(resumo?.linhas).toContainEqual(['Lançamentos', 3]);
    expect(resumo?.linhas).toContainEqual(['Sacos distribuídos', 30]);
    expect(resumo?.linhas).toContainEqual(['Pastos sem distribuição', 'Pasto 22']);
  });

  it('o nome do arquivo sai do período, sem espaço nem barra', () => {
    expect(nomeDaPlanilhaDaFazenda(HISTORICO)).toBe('distribuicoes-01-11-30-11.xlsx');
  });
});
