import type { CategoriaDoFechamentoDaTelaDeNutricao, DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { somar, variacaoEmPercentual } from './formatar.ts';

export type TotaisDoFechamento = {
  readonly cabecas: number;
  readonly alvoGramas: number;
  readonly realGramas: number;
  readonly variacaoPct: number;
  readonly custoRealCabDia: number;
  readonly custoPlanejadoCabDia: number;
  readonly custoRealNoMes: number;
  readonly custoPlanejadoNoMes: number;
};

export function foraDaTolerancia(categoria: CategoriaDoFechamentoDaTelaDeNutricao) {
  const variacao = variacaoEmPercentual(categoria.realGramas, categoria.alvoGramas);
  return Math.abs(variacao) > categoria.toleranciaPct;
}

function ponderada(
  categorias: readonly CategoriaDoFechamentoDaTelaDeNutricao[],
  valor: (categoria: CategoriaDoFechamentoDaTelaDeNutricao) => number,
  cabecas: number,
) {
  return cabecas === 0 ? 0 : somar(categorias.map((categoria) => valor(categoria) * categoria.cabecas)) / cabecas;
}

export function totaisDoFechamento(conteudo: DadosDoFechamentoDaTelaDeNutricao): TotaisDoFechamento {
  const { categorias, diasDoMes } = conteudo;
  const cabecas = somar(categorias.map((categoria) => categoria.cabecas));
  const alvoGramas = ponderada(categorias, (categoria) => categoria.alvoGramas, cabecas);
  const realGramas = ponderada(categorias, (categoria) => categoria.realGramas, cabecas);
  const custoRealCabDia = ponderada(categorias, (categoria) => categoria.custoRealCabDia, cabecas);
  const custoPlanejadoCabDia = ponderada(categorias, (categoria) => categoria.custoPlanejadoCabDia, cabecas);
  return {
    cabecas,
    alvoGramas,
    realGramas,
    variacaoPct: variacaoEmPercentual(realGramas, alvoGramas),
    custoRealCabDia,
    custoPlanejadoCabDia,
    custoRealNoMes: custoRealCabDia * cabecas * diasDoMes,
    custoPlanejadoNoMes: custoPlanejadoCabDia * cabecas * diasDoMes,
  };
}
