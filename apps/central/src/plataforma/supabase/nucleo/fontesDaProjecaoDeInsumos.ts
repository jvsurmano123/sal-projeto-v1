import type { RebanhoPorCategoria } from '@central/dominio';
import type {
  CategoriaLida,
  LinhaDoItemDoPan,
  LinhaDoRebanhoPlanejado,
  LinhaDoSanitario,
  LinhaDoTrato,
  LinhasDasFormulas,
} from './linhasDaProjecaoDeInsumos.ts';

const MESES_DO_ANO = 12;

export type CabecasDoAno = ReadonlyArray<Readonly<Record<string, number>>>;

export type ItemDoPanProjetado = {
  readonly categoria: string;
  readonly mes: number;
  readonly gramasPorCabecaDia: number;
  readonly suplementoId: string;
};

export type IngredienteVigente = { readonly insumoId: string; readonly inclusao: number };

export type FormulasVigentes = Readonly<Record<string, ReadonlyArray<IngredienteVigente>>>;

export type CategoriasPorId = ReadonlyMap<string, CategoriaLida>;

export function categoriasPorId(categorias: ReadonlyArray<CategoriaLida>): CategoriasPorId {
  return new Map(categorias.map((categoria) => [categoria.id, categoria]));
}

function codigoDa(categorias: CategoriasPorId, categoriaId: string): string {
  return categorias.get(categoriaId)?.codigo ?? categoriaId;
}

function mesDaLinha(mes: number): number {
  return mes - 1;
}

export function cabecasDoRebanhoProjetado(meses: ReadonlyArray<RebanhoPorCategoria>): CabecasDoAno {
  return meses.map((mes) =>
    Object.fromEntries(Object.entries(mes).filter((par): par is [string, number] => typeof par[1] === 'number')),
  );
}

export function cabecasDoRebanhoPlanejado(
  linhas: ReadonlyArray<LinhaDoRebanhoPlanejado>,
  categorias: CategoriasPorId,
): CabecasDoAno {
  const meses: Record<string, number>[] = Array.from({ length: MESES_DO_ANO }, () => ({}));
  for (const linha of linhas) {
    const doMes = meses[mesDaLinha(linha.mes)];
    if (doMes === undefined) continue;
    const codigo = codigoDa(categorias, linha.categoria_id);
    doMes[codigo] = (doMes[codigo] ?? 0) + linha.cabecas;
  }
  return meses;
}

export function itensDoPan(
  linhas: ReadonlyArray<LinhaDoItemDoPan>,
  categorias: CategoriasPorId,
): ReadonlyArray<ItemDoPanProjetado> {
  return linhas.flatMap((linha) =>
    linha.g_cab_dia === null || linha.suplemento_id === null
      ? []
      : [
          {
            categoria: codigoDa(categorias, linha.categoria_id),
            mes: mesDaLinha(linha.mes),
            gramasPorCabecaDia: linha.g_cab_dia,
            suplementoId: linha.suplemento_id,
          },
        ],
  );
}

type VersaoDaFormula = LinhasDasFormulas['versoes'][number];

function maisRecente(atual: VersaoDaFormula | undefined, candidata: VersaoDaFormula): VersaoDaFormula {
  if (atual === undefined || candidata.vigente_desde > atual.vigente_desde) return candidata;
  return candidata.vigente_desde === atual.vigente_desde && candidata.numero > atual.numero ? candidata : atual;
}

function versoesVigentes(linhas: LinhasDasFormulas, hoje: string): ReadonlyMap<string, VersaoDaFormula> {
  const porFormula = new Map<string, VersaoDaFormula>();
  for (const versao of linhas.versoes) {
    if (versao.vigente_desde > hoje) continue;
    porFormula.set(versao.formula_id, maisRecente(porFormula.get(versao.formula_id), versao));
  }
  return porFormula;
}

function ingredientesDaVersao(linhas: LinhasDasFormulas, versaoId: string): ReadonlyArray<IngredienteVigente> {
  return linhas.ingredientes
    .filter((ingrediente) => ingrediente.formula_versao_id === versaoId)
    .map((ingrediente) => ({ insumoId: ingrediente.insumo_fazenda_id, inclusao: ingrediente.inclusao }));
}

export function formulasVigentes(linhas: LinhasDasFormulas, hoje: string): FormulasVigentes {
  const vigentes = versoesVigentes(linhas, hoje);
  const porSuplemento: Record<string, ReadonlyArray<IngredienteVigente>> = {};
  for (const formula of linhas.formulas) {
    const versao = vigentes.get(formula.id);
    const ingredientes = versao === undefined ? [] : ingredientesDaVersao(linhas, versao.id);
    if (ingredientes.length > 0) porSuplemento[formula.suplemento_id] = ingredientes;
  }
  return porSuplemento;
}

export function operacoesDosTratos(linhas: ReadonlyArray<LinhaDoTrato>) {
  return linhas.map((linha) => ({
    insumoId: linha.insumo_id,
    doseKgHa: linha.dose_kg_ha,
    areaHa: linha.area_ha,
    mes: mesDaLinha(linha.mes),
  }));
}

export function itensDoSanitario(linhas: ReadonlyArray<LinhaDoSanitario>, categorias: CategoriasPorId) {
  return linhas.map((linha) => ({
    insumoId: linha.produto_id,
    categoria: codigoDa(categorias, linha.categoria_id),
    mes: mesDaLinha(linha.mes),
    dose: linha.dose,
    unidade: linha.unidade_dose,
  }));
}
