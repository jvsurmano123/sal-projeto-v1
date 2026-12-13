import type {
  DadosDoHistoricoDeDistribuicoesDaTelaDeRotina,
  LancamentoDeDistribuicaoDaTelaDeRotina,
} from '@central/aplicacao';
import {
  abasDoHistoricoDeDistribuicoes,
  nomeDaPlanilhaDoHistorico,
  type HistoricoParaPlanilha,
  type LancamentoNormalizado,
} from '../../comum/exportacao/historicoDeDistribuicoes.ts';
import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';

export const DIAS_DO_HISTORICO_DA_PLANILHA = 30;

function problemasDoLancamento(lancamento: LancamentoDeDistribuicaoDaTelaDeRotina): string {
  const motivos: string[] = [];
  if (lancamento.qualidade === 'ruim') motivos.push('Qualidade do cocho ruim');
  if (lancamento.sacosAntes !== null && lancamento.sacosAntes > 0)
    motivos.push('Sobra no cocho antes do abastecimento');
  if (lancamento.noMapa === 'nao') motivos.push('Lançado fora do pasto');
  if (lancamento.envio === 'revisao') motivos.push('Envio em revisão');
  return motivos.join(' · ');
}

function pesoDoLancamento(lancamento: LancamentoDeDistribuicaoDaTelaDeRotina): number | null {
  if (lancamento.pesoKg !== undefined) return lancamento.pesoKg;
  const sacos = (lancamento.sacosNoCocho ?? lancamento.sacosAdicionados) + (lancamento.sacosNoReservatorio ?? 0);
  const pesoDoSacoKg = lancamento.pesoDoSacoKg;
  return pesoDoSacoKg === undefined || pesoDoSacoKg === null ? null : sacos * pesoDoSacoKg;
}

function loteIdDoLancamento(lancamento: { readonly loteId?: string | null }): string | null {
  return lancamento.loteId ?? null;
}

function normalizado(lancamento: LancamentoDeDistribuicaoDaTelaDeRotina): LancamentoNormalizado {
  return {
    id: lancamento.id,
    dia: lancamento.data,
    registradoEm: lancamento.registradoEm ?? '',
    retiro: lancamento.retiro,
    pasto: lancamento.pasto,
    lote: lancamento.lote ?? null,
    loteId: loteIdDoLancamento(lancamento),
    cabecas: lancamento.cabecas ?? null,
    metaEmGramas: lancamento.metaEmGramas ?? null,
    sacosNoCocho: lancamento.sacosNoCocho ?? lancamento.sacosAdicionados,
    sacosNoReservatorio: lancamento.sacosNoReservatorio ?? 0,
    sacosAntes: lancamento.sacosAntes,
    pesoDoSacoKg: lancamento.pesoDoSacoKg ?? null,
    pesoKg: pesoDoLancamento(lancamento),
    cocho: lancamento.qualidade ?? 'sem_dado',
    lancadoPor: lancamento.autor ?? '',
    problemas: problemasDoLancamento(lancamento),
  };
}

export function historicoParaPlanilha(historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina): HistoricoParaPlanilha {
  const lancamentos = historico.lancamentos.map(normalizado);
  return {
    resumo: {
      periodo: historico.periodo,
      pastosAtendidos: historico.pastosNoTotal - historico.pastosSemDistribuicao.length,
      pastosTotal: historico.pastosNoTotal,
      pastosSemDistribuicao: historico.pastosSemDistribuicao,
      pesoDoSacoKg: historico.kgPorSaco,
      totalDeSacos: historico.sacosNoPeriodo,
      totalKg: lancamentos.reduce((soma, lancamento) => soma + (lancamento.pesoKg ?? 0), 0),
      atualizadoAs: `há ${String(historico.atualizadoHaMinutos)} min`,
      lancamentosComCochoRuim: historico.lancamentos.filter((lancamento) => lancamento.qualidade === 'ruim').length,
      retiros: historico.retiros,
      diasDoPeriodo: historico.diasDoPeriodo ?? DIAS_DO_HISTORICO_DA_PLANILHA,
    },
    lancamentos,
    anterioresDoReservatorio: (historico.anterioresDoReservatorio ?? []).map(normalizado),
    metasPorLote: historico.metasPorLote ?? {},
    animaisDiaPorLote: historico.animaisDiaPorLote ?? {},
  };
}

export function abasDaPlanilhaDaRotina(
  historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina,
): ReadonlyArray<AbaDaPlanilha> {
  return abasDoHistoricoDeDistribuicoes(historicoParaPlanilha(historico));
}

export function nomeDaPlanilhaDaRotina(historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina): string {
  return nomeDaPlanilhaDoHistorico(historico.periodo);
}
