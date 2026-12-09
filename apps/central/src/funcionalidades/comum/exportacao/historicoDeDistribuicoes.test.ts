import { describe, expect, it } from 'vitest';
import {
  abasDoHistoricoDeDistribuicoes,
  nomeDaPlanilhaDoHistorico,
  type HistoricoParaPlanilha,
  type LancamentoNormalizado,
} from './historicoDeDistribuicoes.ts';

const LANCAMENTO: LancamentoNormalizado = {
  id: 'a',
  dia: '28/11',
  registradoEm: '2026-11-28T10:40:00Z',
  retiro: 'Sede',
  pasto: 'Pasto 01',
  lote: 'Vacas',
  cabecas: 120,
  metaEmGramas: 400,
  sacosNoCocho: 8,
  sacosNoReservatorio: 2,
  sacosAntes: 6,
  pesoDoSacoKg: 25,
  pesoKg: 250,
  cocho: 'boa',
  lancadoPor: 'Joaquim',
  desvio: '',
};

const HISTORICO: HistoricoParaPlanilha = {
  resumo: {
    periodo: '01/11 a 30/11',
    pastosAtendidos: 3,
    pastosTotal: 5,
    pastosSemDistribuicao: ['Pasto 22'],
    pesoDoSacoKg: 25,
    totalDeSacos: 30,
    totalKg: 750,
    atualizadoAs: '07:12',
    lancamentosComCochoRuim: 1,
    retiros: ['Sede', 'Retiro Novo'],
    diasDoPeriodo: 30,
  },
  metasPorLote: { Vacas: { gramasPorCabeca: 400, origem: 'pan' } },
  lancamentos: [
    LANCAMENTO,
    {
      ...LANCAMENTO,
      id: 'b',
      registradoEm: '2026-11-29T10:40:00Z',
      retiro: 'Retiro Novo',
      pasto: 'Pasto 07',
      sacosNoCocho: 6,
      sacosNoReservatorio: 0,
      sacosAntes: 4,
      pesoKg: 150,
      cocho: 'ruim',
      lancadoPor: 'Valdir',
      desvio: 'Qualidade do cocho ruim',
    },
    {
      ...LANCAMENTO,
      id: 'c',
      registradoEm: '2026-11-30T10:40:00Z',
      pasto: 'Pasto 01',
      sacosNoCocho: 5,
      sacosNoReservatorio: 0,
      sacosAntes: 1,
      pesoKg: 125,
      lancadoPor: 'Edson',
    },
  ],
};

describe('D-844 · as abas do relatório do app atual (exportService.ts), coluna a coluna', () => {
  it('tem as abas do app atual: resumo executivo, logística, desvios, consumo bomba e uma por retiro', () => {
    expect(abasDoHistoricoDeDistribuicoes(HISTORICO).map((aba) => aba.nome)).toEqual([
      'Resumo executivo',
      'Logística',
      'Desvios',
      'Consumo bomba',
      'Sede',
      'Retiro Novo',
    ]);
  });

  it('LOGÍSTICA: DATA/HORA, RETIRO, PASTO, COCHO (SC), RES. ADIC., TOTAL (SC), PESO (KG), ENTREGUE POR', () => {
    const logistica = abasDoHistoricoDeDistribuicoes(HISTORICO).find((aba) => aba.nome === 'Logística');
    expect(logistica?.colunas.map((coluna) => coluna.titulo)).toEqual([
      'Data/hora',
      'Retiro',
      'Pasto',
      'Cocho (SC)',
      'Res. adic.',
      'Total (SC)',
      'Peso (kg)',
      'Entregue por',
    ]);
    expect(logistica?.linhas[0]?.slice(3, 8)).toEqual([8, 2, 10, 250, 'Joaquim']);
  });

  it('DESVIOS: RETIRO, PASTO, LOTE, CAB, DIAS, ESP. (g), REAL. (g), DESVIO (%) e a análise visual', () => {
    const desvios = abasDoHistoricoDeDistribuicoes(HISTORICO).find((aba) => aba.nome === 'Desvios');
    expect(desvios?.colunas.map((coluna) => coluna.titulo)).toEqual([
      'Retiro',
      'Pasto',
      'Lote',
      'Cab',
      'Dias',
      'Esp. (g)',
      'Real. (g)',
      'Desvio (%)',
      'Análise visual',
    ]);
    expect(desvios?.linhas).toHaveLength(3);
    const linha = desvios?.linhas[0] ?? [];
    expect(linha.slice(0, 5)).toEqual(['Sede', 'Pasto 01', 'Vacas', 120, 30]);
    expect(linha[5]).toBe(400);
    expect(typeof linha[6]).toBe('number');
    expect(typeof linha[7]).toBe('number');
    expect(String(linha[8]).endsWith('%')).toBe(true);
    expect(desvios?.linhas.slice(1).map((nota) => String(nota[0]))).toEqual([
      'Cabeças pela composição atual do lote, sem reconstrução histórica do rebanho',
      'Dias do período exportado',
    ]);
  });

  it('a meta de referência é marcada na célula quando o lote não tem PAN no mês', () => {
    const semPan = { ...HISTORICO, metasPorLote: { Vacas: { gramasPorCabeca: 350, origem: 'referencia' as const } } };
    const desvios = abasDoHistoricoDeDistribuicoes(semPan).find((aba) => aba.nome === 'Desvios');
    expect(String(desvios?.linhas[0]?.[8]).includes('meta de referência')).toBe(true);
  });

  it('CONSUMO BOMBA: saldo anterior e atual, dias, consumo e consumo diário', () => {
    const consumo = abasDoHistoricoDeDistribuicoes(HISTORICO).find((aba) => aba.nome === 'Consumo bomba');
    expect(consumo?.colunas.map((coluna) => coluna.titulo)).toEqual([
      'Retiro',
      'Pasto',
      'Data anterior',
      'Data atual',
      'Dias',
      'Saldo anterior (SC)',
      'Saldo atual (SC)',
      'Consumo (SC)',
      'Cons. diário (SC)',
    ]);
    expect(consumo?.linhas[0]).toEqual(['Sede', 'Pasto 01', '28/11/2026', '30/11/2026', 2, 8, 1, 7, 3.5]);
  });

  it('a aba por retiro mantém DATA, PASTO, SACOS, QUAL. COCHO e USUÁRIO', () => {
    const sede = abasDoHistoricoDeDistribuicoes(HISTORICO).find((aba) => aba.nome === 'Sede');
    expect(sede?.colunas.map((coluna) => coluna.titulo)).toEqual(['Data', 'Pasto', 'Sacos', 'Qual. cocho', 'Usuário']);
    expect(sede?.linhas).toHaveLength(2);
    expect(sede?.linhas[0]?.slice(1, 5)).toEqual(['Pasto 01', 10, 'Boa', 'Joaquim']);
  });

  it('o nome do arquivo sai do período, sem espaço nem barra', () => {
    expect(nomeDaPlanilhaDoHistorico(HISTORICO.resumo.periodo)).toBe('distribuicoes-01-11-30-11.xlsx');
  });
});
