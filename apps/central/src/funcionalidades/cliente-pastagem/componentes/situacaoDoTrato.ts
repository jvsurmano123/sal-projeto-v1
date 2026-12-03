import type { OperacaoDeTratoDaTelaDePastagem } from '@central/aplicacao';

export type SituacaoDoTrato = 'concluida' | 'em-andamento' | 'atrasada' | 'a-fazer';

export function areaExecutada(operacao: OperacaoDeTratoDaTelaDePastagem) {
  return operacao.execucoes.reduce((soma, execucao) => soma + execucao.areaFeitaHa, 0);
}

export function quantidadeExecutada(operacao: OperacaoDeTratoDaTelaDePastagem) {
  return operacao.execucoes.reduce((soma, execucao) => soma + (execucao.quantidade ?? 0), 0);
}

export function percentualDoTrato(operacao: OperacaoDeTratoDaTelaDePastagem) {
  if (operacao.areaPlanejadaHa === 0) return 0;
  return Math.min(100, Math.round((areaExecutada(operacao) / operacao.areaPlanejadaHa) * 100));
}

export function situacaoDoTrato(operacao: OperacaoDeTratoDaTelaDePastagem): SituacaoDoTrato {
  const feita = areaExecutada(operacao);
  if (feita >= operacao.areaPlanejadaHa && feita > 0) return 'concluida';
  if (feita > 0) return 'em-andamento';
  if (operacao.atrasada === 'sim') return 'atrasada';
  return 'a-fazer';
}

export function numeroPtBr(valor: number) {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}
