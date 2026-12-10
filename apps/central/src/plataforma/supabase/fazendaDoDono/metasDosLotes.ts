import type { MetaDoLote } from '../../../funcionalidades/fazenda-do-dono/tiposDaMeta.ts';
import type { LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';

type MesDoPeriodo = { readonly ano: number; readonly mes: number; readonly dias: number };

const UM_DIA = 86_400_000;

function diasEntre(inicio: string, fim: string): number {
  return Math.max(1, Math.round((Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / UM_DIA) + 1);
}

function mesesDoPeriodo(inicio: string, fim: string): ReadonlyArray<MesDoPeriodo> {
  const meses = new Map<string, MesDoPeriodo>();
  const primeiro = Date.parse(`${inicio}T00:00:00Z`);
  const ultimo = Date.parse(`${fim}T00:00:00Z`);
  for (let instante = primeiro; instante <= ultimo; instante += UM_DIA) {
    const data = new Date(instante);
    const ano = data.getUTCFullYear();
    const mes = data.getUTCMonth() + 1;
    const chave = `${String(ano)}-${String(mes)}`;
    const atual = meses.get(chave);
    meses.set(chave, { ano, mes, dias: (atual?.dias ?? 0) + 1 });
  }
  return [...meses.values()];
}

function versaoPublicadaDoAno(linhas: LinhasDasDistribuicoes, ano: number): string | undefined {
  return linhas.panPublicados.find((publicado) => publicado.ano === ano)?.versao_publicada_id;
}

function gramasDoMes(
  linhas: LinhasDasDistribuicoes,
  categorias: ReadonlyMap<string, number>,
  { ano, mes }: MesDoPeriodo,
): number | null {
  const versao = versaoPublicadaDoAno(linhas, ano);
  if (versao === undefined) return null;
  const itensDoMes = linhas.panItens.filter((item) => item.documento_versao_id === versao && item.mes === mes);
  if (itensDoMes.length === 0) return null;
  let somaCabecas = 0;
  let somaGramas = 0;
  for (const [categoriaId, cabecas] of categorias) {
    const item = itensDoMes.find((candidato) => candidato.categoria_id === categoriaId);
    somaCabecas += cabecas;
    somaGramas += cabecas * (item?.g_cab_dia ?? 0);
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
  const comPanEmTodosOsMeses = meses.every((mes) => gramasDoMes(linhas, categorias, mes) !== null);
  if (comPanEmTodosOsMeses) {
    const somaDias = meses.reduce((soma, mes) => soma + mes.dias, 0);
    const gramas = meses.reduce((soma, mes) => soma + (gramasDoMes(linhas, categorias, mes) ?? 0) * mes.dias, 0);
    return { gramasPorCabeca: gramas / somaDias, origem: 'pan' };
  }
  return reserva === null ? undefined : { gramasPorCabeca: reserva, origem: 'referencia' };
}

export function metasDosLotes(
  linhas: LinhasDasDistribuicoes,
  lancamentos: ReadonlyArray<{
    readonly loteId?: string | null;
    readonly metaEmGramas?: number | null;
    readonly registradoEm?: string;
  }>,
): Readonly<Record<string, MetaDoLote>> {
  const meses = mesesDoPeriodo(linhas.inicio, linhas.fim);
  const metas: Record<string, MetaDoLote> = {};
  for (const lote of linhas.lotes) {
    const reserva =
      lancamentos
        .filter((lancamento) => lancamento.loteId === lote.id)
        .sort((a, b) => (a.registradoEm ?? '').localeCompare(b.registradoEm ?? ''))[0]?.metaEmGramas ?? null;
    const meta = metaDoLote({ linhas, loteId: lote.id, meses, reserva });
    if (meta !== undefined) metas[lote.nome] = meta;
  }
  return metas;
}

export function diasDoPeriodoDe(linhas: LinhasDasDistribuicoes): number {
  return diasEntre(linhas.inicio, linhas.fim);
}
