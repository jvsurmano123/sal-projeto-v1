import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import type { RebanhoProjetado } from '../cliente-rebanho/projecao.ts';

export type LinhaDoItemDoPan = {
  readonly categoria_id: string;
  readonly mes: number;
  readonly g_cab_dia: number | null;
  readonly suplemento_id: string | null;
};

export type LinhaDoRebanhoPlanejado = { readonly categoria_id: string; readonly mes: number; readonly cabecas: number };

export type LinhaDoSuplementoDoPan = {
  readonly suplemento_id: string;
  readonly peso_saco_kg: number | null;
  readonly suplemento: { readonly nome: string } | null;
};

export type LinhaDaFormula = { readonly id: string; readonly suplemento_id: string };

export type LinhaDaVersaoDaFormula = {
  readonly id: string;
  readonly formula_id: string;
  readonly numero: number;
  readonly vigente_desde: string;
};

export type LinhaDoIngrediente = {
  readonly formula_versao_id: string;
  readonly insumo_fazenda_id: string;
  readonly inclusao: number;
};

export type LinhaDoTrato = {
  readonly insumo_id: string;
  readonly dose_kg_ha: number;
  readonly area_ha: number;
  readonly mes: number;
};

export type LinhaDoSanitario = {
  readonly categoria_id: string;
  readonly mes: number;
  readonly produto_id: string;
  readonly dose: number;
  readonly unidade_dose: string;
};

export type LinhaDoInsumo = {
  readonly id: string;
  readonly nome: string;
  readonly estoque_seguranca_kg: number | null;
  readonly prazo_entrega_dias: number | null;
};

export type LinhaDoSaldo = {
  readonly insumo_fazenda_id: string | null;
  readonly suplemento_id: string | null;
  readonly quilos: number | null;
  readonly sacos: number | null;
};

export type CategoriaLida = { readonly id: string; readonly codigo: string; readonly nome: string };

export type LinhasDoPan = {
  readonly publicado: 'sim' | 'nao';
  readonly itens: ReadonlyArray<LinhaDoItemDoPan>;
  readonly rebanhoPlanejado: ReadonlyArray<LinhaDoRebanhoPlanejado>;
  readonly suplementos: ReadonlyArray<LinhaDoSuplementoDoPan>;
};

export type LinhasDasFormulas = {
  readonly formulas: ReadonlyArray<LinhaDaFormula>;
  readonly versoes: ReadonlyArray<LinhaDaVersaoDaFormula>;
  readonly ingredientes: ReadonlyArray<LinhaDoIngrediente>;
};

export type LinhasDaProjecaoDeInsumos = {
  readonly hoje: string;
  readonly reais: 'sim' | 'nao';
  readonly pan: LinhasDoPan;
  readonly rebanhoProjetado: RebanhoProjetado;
  readonly categorias: ReadonlyArray<CategoriaLida>;
  readonly formulas: LinhasDasFormulas;
  readonly dieta: unknown;
  readonly tratos: ReadonlyArray<LinhaDoTrato>;
  readonly sanitario: ReadonlyArray<LinhaDoSanitario>;
  readonly insumos: ReadonlyArray<LinhaDoInsumo>;
  readonly saldos: ReadonlyArray<LinhaDoSaldo>;
  readonly precos: ReadonlyArray<PrecoDoClienteDaTelaDeEstoque>;
};
