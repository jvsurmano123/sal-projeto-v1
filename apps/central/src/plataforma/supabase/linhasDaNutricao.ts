import {
  criarFracao,
  criarGramasPorCabecaDia,
  criarPesoDoSaco,
  criarReaisPorKg,
  falha,
  SEM_PRECO,
  sucesso,
  type Resultado,
} from '@central/dominio';
import type {
  CustoDoInsumo,
  EmbalagemAtiva,
  FormulaVigente,
  IngredienteDaFormula,
  SuplementoDaFazenda,
} from '@central/aplicacao';
import { converterTodas, LINHA_INVALIDA, type LinhaInvalida } from './respostaDaLeitura';

export const COLUNAS_DO_SUPLEMENTO = 'id, nome, consumo_referencia_g';

export type LinhaDoSuplemento = {
  readonly id: string;
  readonly nome: string;
  readonly consumo_referencia_g: number | null;
};

export const COLUNAS_DA_EMBALAGEM = 'suplemento_id, peso_kg';

export type LinhaDaEmbalagem = { readonly suplemento_id: string; readonly peso_kg: number };

export const COLUNAS_DA_FORMULA =
  'suplemento_id, formula_versao (numero, formula_ingrediente (insumo_fazenda_id, inclusao))';

export type LinhaDoIngrediente = { readonly insumo_fazenda_id: string; readonly inclusao: number };

export type LinhaDaVersaoDaFormula = {
  readonly numero: number;
  readonly formula_ingrediente: ReadonlyArray<LinhaDoIngrediente>;
};

export type LinhaDaFormula = {
  readonly suplemento_id: string;
  readonly formula_versao: ReadonlyArray<LinhaDaVersaoDaFormula>;
};

export const COLUNAS_DO_CUSTO_DO_INSUMO = 'id, custo_kg';

export type LinhaDoCustoDoInsumo = { readonly id: string | null; readonly custo_kg: number | null };

export function suplementoDaLinha(linha: LinhaDoSuplemento): Resultado<SuplementoDaFazenda, LinhaInvalida> {
  if (linha.consumo_referencia_g === null) {
    return sucesso({ id: linha.id, nome: linha.nome, consumoDeReferencia: null });
  }
  const consumo = criarGramasPorCabecaDia(linha.consumo_referencia_g);
  return consumo.ok
    ? sucesso({ id: linha.id, nome: linha.nome, consumoDeReferencia: consumo.valor })
    : falha(LINHA_INVALIDA);
}

export function embalagemDaLinha(linha: LinhaDaEmbalagem): Resultado<EmbalagemAtiva, LinhaInvalida> {
  const peso = criarPesoDoSaco(linha.peso_kg);
  return peso.ok ? sucesso({ suplementoId: linha.suplemento_id, pesoDoSaco: peso.valor }) : falha(LINHA_INVALIDA);
}

function ingredienteDaLinha(linha: LinhaDoIngrediente): Resultado<IngredienteDaFormula, LinhaInvalida> {
  const inclusao = criarFracao(linha.inclusao);
  return inclusao.ok ? sucesso({ insumoId: linha.insumo_fazenda_id, inclusao: inclusao.valor }) : falha(LINHA_INVALIDA);
}

export function formulasVigentesDasLinhas(
  linhas: ReadonlyArray<LinhaDaFormula>,
): Resultado<ReadonlyArray<FormulaVigente>, LinhaInvalida> {
  const vigentes: FormulaVigente[] = [];
  for (const linha of linhas) {
    const [ultima] = [...linha.formula_versao].sort((a, b) => b.numero - a.numero);
    if (ultima === undefined) continue;
    const ingredientes = converterTodas(ultima.formula_ingrediente, ingredienteDaLinha);
    if (!ingredientes.ok) return ingredientes;
    vigentes.push({ suplementoId: linha.suplemento_id, ingredientes: ingredientes.valor });
  }
  return sucesso(vigentes);
}

export function custoDoInsumoDaLinha(linha: LinhaDoCustoDoInsumo): Resultado<CustoDoInsumo, LinhaInvalida> {
  if (linha.id === null) return falha(LINHA_INVALIDA);
  if (linha.custo_kg === null) {
    return sucesso({ insumoId: linha.id, custo: SEM_PRECO });
  }
  const custo = criarReaisPorKg(linha.custo_kg);
  return custo.ok ? sucesso({ insumoId: linha.id, custo: custo.valor }) : falha(LINHA_INVALIDA);
}
