import { GRAMAS_POR_QUILO } from '../quilos.ts';
import type { CustoDoSuplementoNoFechamento, OrigemDoCustoNoFechamento } from './tipos.ts';

export type CustoDaCategoria = {
  readonly custoRealCabDia: number;
  readonly custoPlanejadoCabDia: number;
  readonly origemDoCusto: OrigemDoCustoNoFechamento;
};

export type CustosDoSuplemento = {
  readonly real: number | null;
  readonly estimado: number | null;
};

const SEM_CUSTO: CustosDoSuplemento = { real: null, estimado: null };

export function custosDoSuplemento(
  custos: ReadonlyArray<CustoDoSuplementoNoFechamento>,
  suplementoId: string | null,
): CustosDoSuplemento {
  if (suplementoId === null) return SEM_CUSTO;
  const encontrado = custos.find((custo) => custo.suplementoId === suplementoId);
  return encontrado === undefined ? SEM_CUSTO : { real: encontrado.porKgPago, estimado: encontrado.porKgDaTabela };
}

function porKgDoFechamento({ real, estimado }: CustosDoSuplemento): {
  readonly porKg: number | null;
  readonly origem: OrigemDoCustoNoFechamento;
} {
  if (real !== null) return { porKg: real, origem: 'real' };
  if (estimado !== null) return { porKg: estimado, origem: 'estimado' };
  return { porKg: null, origem: 'sem_base' };
}

function custoPorCabecaDia(gramas: number, porKg: number | null): number {
  return porKg === null ? 0 : (gramas / GRAMAS_POR_QUILO) * porKg;
}

export function custoDaCategoria({
  real,
  alvo,
  custos,
}: {
  readonly real: number;
  readonly alvo: number;
  readonly custos: CustosDoSuplemento;
}): CustoDaCategoria {
  const { porKg, origem } = porKgDoFechamento(custos);
  return {
    custoRealCabDia: custoPorCabecaDia(real, porKg),
    custoPlanejadoCabDia: custoPorCabecaDia(alvo, custos.estimado),
    origemDoCusto: origem,
  };
}

export function origemDoCustoDoTotal(
  categorias: ReadonlyArray<{ readonly origemDoCusto: OrigemDoCustoNoFechamento }>,
): OrigemDoCustoNoFechamento {
  if (categorias.some((categoria) => categoria.origemDoCusto === 'estimado')) return 'estimado';
  if (categorias.some((categoria) => categoria.origemDoCusto === 'real')) return 'real';
  return 'sem_base';
}
