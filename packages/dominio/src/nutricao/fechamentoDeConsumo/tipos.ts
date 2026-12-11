import type { VersaoDoPan } from '../pan.ts';

export type CategoriaDoFechamento = { readonly id: string; readonly codigo: string; readonly nome: string };

export type LoteDoFechamento = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly composicao: ReadonlyArray<{ readonly cabecas: number; readonly categoria: CategoriaDoFechamento | null }>;
  readonly cochos: ReadonlyArray<{
    readonly cochoId: string;
    readonly suplementoId: string;
    readonly categoriasAtendidas: ReadonlyArray<string>;
  }>;
};

export type IngredienteDaFormulaDoFechamento = {
  readonly nome: string;
  readonly inclusao: number;
  readonly doCatalogo: boolean;
};

export type VersaoDaFormulaDoFechamento = {
  readonly numero: number;
  readonly ingredientes: ReadonlyArray<IngredienteDaFormulaDoFechamento>;
};

export type FormulaDoFechamento = {
  readonly suplementoId: string;
  readonly versao: VersaoDaFormulaDoFechamento | null;
};

export type CustoDoSuplementoNoFechamento = {
  readonly suplementoId: string;
  readonly porKgPago: number | null;
  readonly porKgDaTabela: number | null;
};

export type FaixaDeToleranciaDoPadrao = {
  readonly suplemento: string;
  readonly minimo: number;
  readonly maximo: number;
};

export type EntradaDoFechamentoDeConsumo = {
  readonly mes: number;
  readonly dias: number;
  readonly lotes: ReadonlyArray<LoteDoFechamento>;
  readonly eventos: ReadonlyArray<{ readonly payload: unknown }>;
  readonly pan: VersaoDoPan | null;
  readonly formulas: ReadonlyArray<FormulaDoFechamento>;
  readonly nomesDeSuplemento: ReadonlyMap<string, string>;
  readonly pesoDoSacoPadrao: number;
  readonly custos: ReadonlyArray<CustoDoSuplementoNoFechamento>;
  readonly faixasDeTolerancia: ReadonlyArray<FaixaDeToleranciaDoPadrao>;
  readonly toleranciaPadraoPct: number;
  readonly distribuicaoPendente: boolean;
};

export type OrigemDoCustoNoFechamento = 'real' | 'estimado' | 'sem_base';

export type LoteDoFechamentoDeConsumo = {
  readonly id: string;
  readonly nome: string;
  readonly cabecas: number;
  readonly cocho: string;
  readonly realGramas: number;
  readonly alvoGramas: number;
};

export type CategoriaDoFechamentoDeConsumo = {
  readonly id: string;
  readonly nome: string;
  readonly suplemento: string;
  readonly cabecas: number;
  readonly alvoGramas: number;
  readonly realGramas: number;
  readonly toleranciaPct: number;
  readonly custoRealCabDia: number;
  readonly custoPlanejadoCabDia: number;
  readonly origemDoCusto: OrigemDoCustoNoFechamento;
  readonly situacao: 'ok' | 'warning' | 'danger';
  readonly lotes: ReadonlyArray<LoteDoFechamentoDeConsumo>;
};

export type SugestaoDeAjusteDoConsumo = {
  readonly categoriaId: string;
  readonly suplemento: string;
  readonly nucleoGramasPorCabeca: number;
  readonly nucleoDePct: number;
  readonly nucleoParaPct: number;
  readonly versaoNova: number;
  readonly ingredientes: ReadonlyArray<{
    readonly nome: string;
    readonly deKgPorT: number;
    readonly paraKgPorT: number;
  }>;
};

export type FechamentoDeConsumo = {
  readonly distribuidoKg: number;
  readonly podeVerReais: 'sim' | 'nao';
  readonly situacaoDoTotal: 'ok' | 'warning' | 'danger';
  readonly origemDoCustoDoTotal: OrigemDoCustoNoFechamento;
  readonly completo: 'sim' | 'nao';
  readonly categorias: ReadonlyArray<CategoriaDoFechamentoDeConsumo>;
  readonly sugestao: SugestaoDeAjusteDoConsumo | null;
};
