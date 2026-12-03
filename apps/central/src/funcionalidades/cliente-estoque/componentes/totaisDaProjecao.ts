import type { DadosDaProjecaoDaTelaDeEstoque, InsumoDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';

export function desembolsoDoMes(insumos: readonly InsumoDaProjecaoDaTelaDeEstoque[], indice: number) {
  return insumos.reduce((soma, insumo) => soma + ((insumo.necessidadeKg[indice] ?? 0) / 1000) * insumo.precoPorT, 0);
}

export function desembolsoTotal(conteudo: DadosDaProjecaoDaTelaDeEstoque) {
  return conteudo.meses.reduce((soma, _mes, indice) => soma + desembolsoDoMes(conteudo.insumos, indice), 0);
}

export function proximaCompra(conteudo: DadosDaProjecaoDaTelaDeEstoque) {
  return [...conteudo.insumos].sort((a, b) => a.compra.dataIso.localeCompare(b.compra.dataIso))[0]?.compra;
}
