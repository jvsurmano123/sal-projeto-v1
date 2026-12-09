import type { LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';
import type { MetaDoLote } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';

type MesDoPeriodo = { readonly mes: number; readonly dias: number };

const UM_DIA = 86_400_000;

function diasEntre(inicio: string, fim: string): number {
  return Math.max(1, Math.round((Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / UM_DIA) + 1);
}

function mesesDoPeriodo(inicio: string, fim: string): ReadonlyArray<MesDoPeriodo> {
  const meses = new Map<number, number>();
  const primeiro = new Date(`${inicio}T00:00:00Z`).getTime();
  const ultimo = new Date(`${fim}T00:00:00Z`).getTime();
  for (let instante = primeiro; instante <= ultimo; instante += UM_DIA) {
    const mes = new Date(instante).getUTCMonth() + 1;
    meses.set(mes, (meses.get(mes) ?? 0) + 1);
  }
  return [...meses.entries()].map(([mes, dias]) => ({ mes, dias }));
}

function gramasDoMes(linhas: LinhasDasDistribuicoes, categorias: ReadonlyMap<string, number>, mes: number) {
  let somaCabecas = 0;
  let somaGramas = 0;
  for (const [categoriaId, cabecas] of categorias) {
    const item = linhas.panItens.find(
      (candidato) => candidato.categoria_id === categoriaId && candidato.mes === mes && candidato.g_cab_dia !== null,
    );
    if (item === undefined || item.g_cab_dia === null) continue;
    somaCabecas += cabecas;
    somaGramas += cabecas * item.g_cab_dia;
  }
  return somaCabecas === 0 ? null : somaGramas / somaCabecas;
}

function categoriasDoLote(linhas: LinhasDasDistribuicoes, loteId: string): ReadonlyMap<string, number> {
  const categorias = new Map<string, number>();
  linhas.composicoes
    .filter((linha) => linha.lote_id === loteId)
    .forEach((linha) => {
      categorias.set(linha.categoria_id, (categorias.get(linha.categoria_id) ?? 0) + linha.cabecas);
    });
  return categorias;
}

function metaDoLote({
  linhas,
  loteId,
  meses,
  reserva,
}: {
  readonly linhas: LinhasDasDistribuicoes;
  readonly loteId: string;
  readonly meses: ReadonlyArray<MesDoPeriodo>;
  readonly reserva: number | null;
}): MetaDoLote | undefined {
  const categorias = categoriasDoLote(linhas, loteId);
  if (categorias.size === 0) return undefined;
  const publicados = new Set(linhas.panPublicados.map((linha) => linha.versao_publicada_id));
  const temPanEmTodosOsMeses = meses.every(({ mes }) => gramasDoMes(linhas, categorias, mes) !== null);
  if (temPanEmTodosOsMeses && publicados.size > 0) {
    const somaDias = meses.reduce((soma, item) => soma + item.dias, 0);
    const gramas = meses.reduce((soma, item) => soma + (gramasDoMes(linhas, categorias, item.mes) ?? 0) * item.dias, 0);
    return { gramasPorCabeca: gramas / somaDias, origem: 'pan' };
  }
  return reserva === null ? undefined : { gramasPorCabeca: reserva, origem: 'referencia' };
}

export function metasDosLotes(
  linhas: LinhasDasDistribuicoes,
  lancamentos: ReadonlyArray<{ readonly loteId?: string | null; readonly metaEmGramas?: number | null }>,
): Readonly<Record<string, MetaDoLote>> {
  const meses = mesesDoPeriodo(linhas.inicio, linhas.fim);
  const metas: Record<string, MetaDoLote> = {};
  for (const lote of linhas.lotes) {
    const reserva = lancamentos.find((lancamento) => lancamento.loteId === lote.id)?.metaEmGramas ?? null;
    const meta = metaDoLote({ linhas, loteId: lote.id, meses, reserva });
    if (meta !== undefined) metas[lote.nome] = meta;
  }
  return metas;
}

export function diasDoPeriodoDe(linhas: LinhasDasDistribuicoes): number {
  return diasEntre(linhas.inicio, linhas.fim);
}
