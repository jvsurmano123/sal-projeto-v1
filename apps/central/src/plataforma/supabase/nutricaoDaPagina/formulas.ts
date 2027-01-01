import type { DadosDasFormulasDaTelaDeNutricao, SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { insumoEntraNaFormula } from '@central/dominio';
import type { PanPublicado } from './pan.ts';
import { formatarDia } from './datas.ts';

export type LinhaDaFormulaDaPagina = {
  readonly suplemento_id: string;
  readonly formula_versao: ReadonlyArray<{
    readonly numero: number;
    readonly vigente_desde: string;
    readonly motivo: string;
    readonly formula_ingrediente: ReadonlyArray<{
      readonly inclusao: number;
      readonly insumo_fazenda: {
        readonly id: string;
        readonly nome: string;
        readonly insumo_catalogo_id: string | null;
      } | null;
    }>;
  }>;
};

export type LinhaDoSuplementoDaPagina = {
  readonly id: string;
  readonly nome: string;
  readonly consumo_referencia_g: number | null;
};

export type LinhaDoLoteComSuplemento = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly lote_cocho: ReadonlyArray<{ readonly suplemento_id: string }>;
};

export type LinhaDoInsumoDaFazenda = {
  readonly id: string;
  readonly nome: string;
  readonly tipo: string;
  readonly insumo_catalogo_id: string | null;
};

const CONSUMO_PADRAO_GRAMAS = 150;
const GRAMAS_POR_QUILO = 1000;

function suplementosDoPan(pan: PanPublicado | null): ReadonlySet<string> {
  if (pan === null) return new Set();
  return new Set(pan.versao.celulas.flatMap(({ celula }) => (celula.tipo === 'suplemento' ? [celula.suplemento] : [])));
}

function suplementoDaPagina({
  suplemento,
  formula,
  lotes,
  usados,
}: {
  readonly suplemento: LinhaDoSuplementoDaPagina;
  readonly formula: LinhaDaFormulaDaPagina | undefined;
  readonly lotes: ReadonlyArray<LinhaDoLoteComSuplemento>;
  readonly usados: ReadonlySet<string>;
}): SuplementoDaTelaDeNutricao {
  const versoes = [...(formula?.formula_versao ?? [])].sort((a, b) => b.numero - a.numero);
  const vigente = versoes[0];
  const ingredientes = (vigente?.formula_ingrediente ?? []).map((ingrediente) => ({
    insumoFazendaId: ingrediente.insumo_fazenda?.id ?? null,
    nome: ingrediente.insumo_fazenda?.nome ?? 'Insumo removido',
    origem:
      ingrediente.insumo_fazenda === null || ingrediente.insumo_fazenda.insumo_catalogo_id === null
        ? ('estoque' as const)
        : ('catalogo' as const),
    kgPorT: Math.round(ingrediente.inclusao * GRAMAS_POR_QUILO * 100) / 100,
  }));
  return {
    id: suplemento.id,
    nome: suplemento.nome,
    referenciaGramas: suplemento.consumo_referencia_g ?? 0,
    versao: vigente?.numero ?? 1,
    valeDesde: vigente === undefined ? '—' : formatarDia(vigente.vigente_desde),
    lotes: lotes
      .filter((lote) => lote.lote_cocho.some((cocho) => cocho.suplemento_id === suplemento.id))
      .map((lote) => `${lote.codigo} ${lote.nome}`),
    usadoEmPanPublicado: usados.has(suplemento.id) ? 'sim' : 'nao',
    ingredientes,
    versoes: versoes.map((versao) => ({
      versao: versao.numero,
      quando: formatarDia(versao.vigente_desde),
      motivo: versao.motivo,
      vigente: versao.numero === vigente?.numero ? 'sim' : 'nao',
    })),
  };
}

export function mapearFormulas({
  suplementos,
  formulas,
  lotes,
  pan,
  insumos,
}: {
  readonly suplementos: ReadonlyArray<LinhaDoSuplementoDaPagina>;
  readonly formulas: ReadonlyArray<LinhaDaFormulaDaPagina>;
  readonly lotes: ReadonlyArray<LinhaDoLoteComSuplemento>;
  readonly pan: PanPublicado | null;
  readonly insumos: ReadonlyArray<LinhaDoInsumoDaFazenda>;
}): DadosDasFormulasDaTelaDeNutricao {
  const porSuplemento = new Map(formulas.map((formula) => [formula.suplemento_id, formula]));
  const usados = suplementosDoPan(pan);
  const referencias = suplementos.flatMap((suplemento) =>
    suplemento.consumo_referencia_g === null ? [] : [suplemento.consumo_referencia_g],
  );
  const media =
    referencias.length === 0
      ? CONSUMO_PADRAO_GRAMAS
      : Math.round(referencias.reduce((total, referencia) => total + referencia, 0) / referencias.length);
  return {
    consumoPadraoGramas: media,
    suplementos: suplementos.map((suplemento) =>
      suplementoDaPagina({ suplemento, formula: porSuplemento.get(suplemento.id), lotes, usados }),
    ),
    lotesDaFazenda: lotes.map((lote) => ({ id: lote.id, nome: `${lote.codigo} ${lote.nome}` })),
    insumosDaFazenda: insumos
      .filter(({ tipo }) => insumoEntraNaFormula(tipo))
      .map((insumo) => ({
        id: insumo.id,
        nome: insumo.nome,
        origem: insumo.insumo_catalogo_id === null ? 'estoque' : 'catalogo',
      })),
  };
}
