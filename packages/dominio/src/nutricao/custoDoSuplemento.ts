import { criarReaisPorKg, type ErroDeReaisPorKg, type ReaisPorKg } from '../compartilhado/dinheiro.ts';
import type { Fracao } from '../compartilhado/fracao.ts';
import { marcar } from '../compartilhado/marca.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { GRAMAS_POR_QUILO } from './quilos.ts';

const TOLERANCIA_DA_SOMA_DAS_INCLUSOES = 1e-9;
const QUILOS_POR_TONELADA = GRAMAS_POR_QUILO;

export const SEM_PRECO = { tipo: 'sem_preco' } as const;

export type SemPreco = typeof SEM_PRECO;

export type CustoPorKg = ReaisPorKg | SemPreco;

export type InsumoNaFormula = { readonly inclusao: Fracao; readonly custo: CustoPorKg };

export type ErroDaFormula =
  | { readonly codigo: 'formula_sem_insumos' }
  | { readonly codigo: 'inclusao_da_formula_nao_soma_um'; readonly soma: number };

export function custoDoSuplementoPorKg(insumos: ReadonlyArray<InsumoNaFormula>): Resultado<CustoPorKg, ErroDaFormula> {
  if (insumos.length === 0) {
    return falha({ codigo: 'formula_sem_insumos' });
  }
  const soma = insumos.reduce((total, { inclusao }) => total + inclusao, 0);
  if (Math.abs(soma - 1) > TOLERANCIA_DA_SOMA_DAS_INCLUSOES) {
    return falha({ codigo: 'inclusao_da_formula_nao_soma_um', soma });
  }
  const parcelas = insumos.flatMap(({ inclusao, custo }) => (typeof custo === 'number' ? [inclusao * custo] : []));
  if (parcelas.length < insumos.length) {
    return sucesso(SEM_PRECO);
  }
  return sucesso(marcar<number, 'ReaisPorKg'>(parcelas.reduce((total, parcela) => total + parcela, 0)));
}

export function reaisPorKgDeReaisPorTonelada(reaisPorTonelada: number): Resultado<ReaisPorKg, ErroDeReaisPorKg> {
  const porTonelada = criarReaisPorKg(reaisPorTonelada);
  return porTonelada.ok ? sucesso(marcar<number, 'ReaisPorKg'>(porTonelada.valor / QUILOS_POR_TONELADA)) : porTonelada;
}
