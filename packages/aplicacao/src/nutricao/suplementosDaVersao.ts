import {
  custoDoSuplementoPorKg,
  falha,
  SEM_PESO_DO_SACO,
  SEM_PRECO,
  sucesso,
  type CustoPorKg,
  type ErroDaFormula,
  type InsumoNaFormula,
  type Resultado,
  type SuplementoDaVersao,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { CustoDoInsumo, FormulaVigente, LeitorDeNutricao } from './portas.ts';

export type FormulaInvalida = {
  readonly codigo: 'formula_invalida';
  readonly suplemento: string;
  readonly motivo: ErroDaFormula;
};

function insumosDaFormula(
  formula: FormulaVigente,
  custos: ReadonlyArray<CustoDoInsumo>,
): ReadonlyArray<InsumoNaFormula> {
  return formula.ingredientes.map(({ insumoId, inclusao }) => ({
    inclusao,
    custo: custos.find((custo) => custo.insumoId === insumoId)?.custo ?? SEM_PRECO,
  }));
}

function custoPorKg(
  suplemento: string,
  formula: FormulaVigente | undefined,
  custos: ReadonlyArray<CustoDoInsumo>,
): Resultado<CustoPorKg, FormulaInvalida> {
  if (formula === undefined) {
    return sucesso(SEM_PRECO);
  }
  const custo = custoDoSuplementoPorKg(insumosDaFormula(formula, custos));
  return custo.ok ? custo : falha({ codigo: 'formula_invalida', suplemento, motivo: custo.erro });
}

export async function lerSuplementosDaVersao(
  nutricao: LeitorDeNutricao,
  fazendaId: string,
  suplementos: ReadonlyArray<string>,
): Promise<Resultado<ReadonlyArray<SuplementoDaVersao>, FalhaDeConexao | FormulaInvalida>> {
  const [embalagens, formulas, custos] = await Promise.all([
    nutricao.lerEmbalagensAtivas(fazendaId),
    nutricao.lerFormulasVigentes(fazendaId),
    nutricao.lerCustosDosInsumos(fazendaId),
  ]);
  if (!embalagens.ok) return embalagens;
  if (!formulas.ok) return formulas;
  if (!custos.ok) return custos;
  const daVersao: SuplementoDaVersao[] = [];
  for (const suplemento of suplementos) {
    const formula = formulas.valor.find(({ suplementoId }) => suplementoId === suplemento);
    const custo = custoPorKg(suplemento, formula, custos.valor);
    if (!custo.ok) {
      return custo;
    }
    const embalagem = embalagens.valor.find(({ suplementoId }) => suplementoId === suplemento);
    daVersao.push({ suplemento, pesoDoSaco: embalagem?.pesoDoSaco ?? SEM_PESO_DO_SACO, custoPorKg: custo.valor });
  }
  return sucesso(daVersao);
}
