import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDaFazenda, historicoParaPlanilha } from './planilhaDoHistoricoDaFazenda.ts';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';

const LANCAMENTO: DistribuicaoLancada = {
  id: 'e1',
  dia: 'qua, 26/11',
  registradoEm: '2026-11-26T09:12:00Z',
  pasto: 'Pasto 01',
  retiro: 'Sede',
  sacos: 8,
  sacosNoCocho: 8,
  sacosNoReservatorio: 2,
  sacosAntes: 6,
  lote: 'Vacas',
  loteId: 'l1',
  cabecas: 120,
  metaEmGramas: 400,
  pesoDoSacoKg: 25,
  pesoKg: 250,
  cocho: 'boa',
  sobraAntes: 'nao',
  local: 'GPS ± 8 m',
  localAlerta: 'nao',
  lancadoPor: 'Joaquim',
  envio: 'enviado',
};

const HISTORICO: HistoricoDeDistribuicoes = {
  periodo: '01/11 a 30/11',
  retiros: ['Sede'],
  pastosAtendidos: 3,
  pastosTotal: 5,
  pastosSemDistribuicao: ['Pasto 22'],
  pesoDoSacoKg: 25,
  atualizadoAs: '07:12',
  totalDeLancamentos: 1,
  totalDeSacos: 10,
  lancamentosPorDia: '0,0',
  lancamentosComCochoRuim: 0,
  lancamentos: [LANCAMENTO],
};

describe('T-411 · a planilha da fazenda usa o modelo normalizado do histórico', () => {
  it('leva para a logística os sacos do cocho, os do reservatório, o total e o peso', () => {
    const logistica = abasDaPlanilhaDaFazenda(HISTORICO).find((aba) => aba.nome === 'Logística');
    expect(logistica?.linhas[0]?.slice(3, 8)).toEqual([8, 2, 10, 250, 'Joaquim']);
  });

  it('a carga total do resumo soma o peso dos lançamentos, não os sacos', () => {
    expect(historicoParaPlanilha(HISTORICO).resumo.totalKg).toBe(250);
  });

  it('descreve o desvio do lançamento em texto, para a análise visual', () => {
    const comDesvio = {
      ...HISTORICO,
      lancamentos: [{ ...LANCAMENTO, cocho: 'ruim' as const, sobraAntes: 'sim' as const, localAlerta: 'sim' as const }],
    };
    const lancamento = historicoParaPlanilha(comDesvio).lancamentos[0];
    expect(lancamento?.problemas).toBe(
      'Qualidade do cocho ruim · Sobra no cocho antes do abastecimento · Lançado fora do pasto',
    );
  });
});
