import {
  abasDoHistoricoDeDistribuicoes,
  nomeDaPlanilhaDoHistorico,
  type HistoricoParaPlanilha,
  type LancamentoNormalizado,
} from '../../comum/exportacao/historicoDeDistribuicoes.ts';
import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';

export const DIAS_DO_HISTORICO_DA_PLANILHA = 30;

const COCHO: Readonly<Record<DistribuicaoLancada['cocho'], LancamentoNormalizado['cocho']>> = {
  boa: 'boa',
  ruim: 'ruim',
  sem_dado: 'sem_dado',
};

function problemasDoLancamento(lancamento: DistribuicaoLancada): string {
  const motivos: string[] = [];
  if (lancamento.cocho === 'ruim') motivos.push('Qualidade do cocho ruim');
  if (lancamento.sobraAntes === 'sim') motivos.push('Sobra no cocho antes do abastecimento');
  if (lancamento.localAlerta === 'sim') motivos.push('Lançado fora do pasto');
  if (lancamento.envio === 'problema') motivos.push('Envio com problema');
  return motivos.join(' · ');
}

function loteIdDoLancamento(lancamento: { readonly loteId?: string | null }): string | null {
  return lancamento.loteId ?? null;
}

function normalizado(lancamento: DistribuicaoLancada): LancamentoNormalizado {
  return {
    id: lancamento.id,
    dia: lancamento.dia,
    registradoEm: lancamento.registradoEm ?? '',
    retiro: lancamento.retiro,
    pasto: lancamento.pasto,
    lote: lancamento.lote ?? null,
    loteId: loteIdDoLancamento(lancamento),
    cabecas: lancamento.cabecas ?? null,
    metaEmGramas: lancamento.metaEmGramas ?? null,
    sacosNoCocho: lancamento.sacosNoCocho ?? lancamento.sacos,
    sacosNoReservatorio: lancamento.sacosNoReservatorio ?? 0,
    sacosAntes: lancamento.sacosAntes ?? null,
    pesoDoSacoKg: lancamento.pesoDoSacoKg ?? null,
    pesoKg: lancamento.pesoKg ?? null,
    cocho: COCHO[lancamento.cocho],
    lancadoPor: lancamento.lancadoPor,
    problemas: problemasDoLancamento(lancamento),
  };
}

export function historicoParaPlanilha(historico: HistoricoDeDistribuicoes): HistoricoParaPlanilha {
  const lancamentos = historico.lancamentos.map(normalizado);
  return {
    resumo: {
      periodo: historico.periodo,
      pastosAtendidos: historico.pastosAtendidos,
      pastosTotal: historico.pastosTotal,
      pastosSemDistribuicao: historico.pastosSemDistribuicao,
      pesoDoSacoKg: historico.pesoDoSacoKg,
      totalDeSacos: historico.totalDeSacos,
      totalKg: lancamentos.reduce((soma, lancamento) => soma + (lancamento.pesoKg ?? 0), 0),
      atualizadoAs: historico.atualizadoAs,
      lancamentosComCochoRuim: historico.lancamentosComCochoRuim,
      retiros: historico.retiros,
      diasDoPeriodo: historico.diasDoPeriodo ?? DIAS_DO_HISTORICO_DA_PLANILHA,
    },
    lancamentos,
    anterioresDoReservatorio: (historico.anterioresDoReservatorio ?? []).map(normalizado),
    metasPorLote: historico.metasPorLote ?? {},
    animaisDiaPorLote: historico.animaisDiaPorLote ?? {},
  };
}

export function abasDaPlanilhaDaFazenda(historico: HistoricoDeDistribuicoes): ReadonlyArray<AbaDaPlanilha> {
  return abasDoHistoricoDeDistribuicoes(historicoParaPlanilha(historico));
}

export function nomeDaPlanilhaDaFazenda(historico: HistoricoDeDistribuicoes): string {
  return nomeDaPlanilhaDoHistorico(historico.periodo);
}
