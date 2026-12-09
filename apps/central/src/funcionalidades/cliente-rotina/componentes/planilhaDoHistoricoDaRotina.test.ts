import type { DadosDoHistoricoDeDistribuicoesDaTelaDeRotina } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { historicoParaPlanilha } from './planilhaDoHistoricoDaRotina.ts';

const HISTORICO: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina = {
  periodo: '01/11 a 30/11',
  retiros: ['Sede'],
  kgPorSaco: 25,
  sacosNoPeriodo: 214,
  lancamentosNoFiltro: 1,
  pastosNoTotal: 24,
  pastosSemDistribuicao: ['Pasto 22', 'Brejão'],
  atualizadoHaMinutos: 3,
  lancamentos: [
    {
      id: 'a',
      data: '28/11 06:40',
      registradoEm: '2026-11-28T09:40:00Z',
      retiro: 'Sede',
      pasto: 'Pasto 01',
      lote: 'Vacas',
      cabecas: 120,
      metaEmGramas: 400,
      pesoDoSacoKg: 25,
      pesoKg: 350,
      noMapa: 'sim',
      sacosAntes: 4,
      sacosAdicionados: 12,
      sacosNoCocho: 12,
      sacosNoReservatorio: 2,
      reservatorio: 'Sim',
      qualidade: 'boa',
      envio: 'enviado',
      autor: 'Valdir',
    },
  ],
};

describe('T-265 · a planilha do cliente usa o mesmo modelo e as mesmas abas da fazenda', () => {
  it('normaliza o lançamento do cliente com lote, meta, peso e autor', () => {
    const lancamento = historicoParaPlanilha(HISTORICO).lancamentos[0];
    expect(lancamento?.lote).toBe('Vacas');
    expect(lancamento?.cabecas).toBe(120);
    expect(lancamento?.metaEmGramas).toBe(400);
    expect(lancamento?.pesoKg).toBe(350);
    expect(lancamento?.lancadoPor).toBe('Valdir');
    expect(lancamento?.cocho).toBe('boa');
  });

  it('os pastos atendidos saem do total do período menos os sem distribuição', () => {
    expect(historicoParaPlanilha(HISTORICO).resumo.pastosAtendidos).toBe(22);
  });
});
