import type {
  CompraDaProjecaoDaTelaDeEstoque,
  DadosDaProjecaoDaTelaDeEstoque,
  InsumoDaProjecaoDaTelaDeEstoque,
} from '@central/aplicacao';

function somaDosConhecidos(valores: ReadonlyArray<number | null>): number | null {
  const conhecidos = valores.filter((valor): valor is number => valor !== null);
  return conhecidos.length === 0 ? null : conhecidos.reduce((soma, valor) => soma + valor, 0);
}

export function compraComData(
  compra: InsumoDaProjecaoDaTelaDeEstoque['compra'],
): compra is CompraDaProjecaoDaTelaDeEstoque {
  return 'dataIso' in compra;
}

export function desembolsoDoMes(insumos: readonly InsumoDaProjecaoDaTelaDeEstoque[], indice: number) {
  return somaDosConhecidos(insumos.map((insumo) => insumo.desembolso[indice] ?? null));
}

export function desembolsoTotal(conteudo: DadosDaProjecaoDaTelaDeEstoque) {
  return somaDosConhecidos(conteudo.meses.map((_mes, indice) => desembolsoDoMes(conteudo.insumos, indice)));
}

export function proximaCompra(conteudo: DadosDaProjecaoDaTelaDeEstoque) {
  return conteudo.insumos
    .map((insumo) => insumo.compra)
    .filter(compraComData)
    .sort((a, b) => a.dataIso.localeCompare(b.dataIso))[0];
}
