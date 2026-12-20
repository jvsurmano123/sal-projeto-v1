import type { LeitorDaTela } from './portas.ts';

export type SituacaoDaCategoriaDaTelaDeNutricao = 'ok' | 'warning' | 'danger';

export type OrigemDoCustoDaTelaDeNutricao = 'real' | 'estimado' | 'sem_base';

export type MesDoFechamentoDaTelaDeNutricao = {
  readonly ano: number;
  readonly mes: number;
  readonly rotulo: string;
  readonly situacao: 'entregue' | 'rascunho' | 'em_curso';
};

export type LoteDoFechamentoDaTelaDeNutricao = {
  readonly id: string;
  readonly nome: string;
  readonly cabecas: number;
  readonly cocho: string;
  readonly realGramas: number;
  readonly alvoGramas: number;
};

export type CategoriaDoFechamentoDaTelaDeNutricao = {
  readonly id: string;
  readonly nome: string;
  readonly suplemento: string;
  readonly suplementoId: string | null;
  readonly cabecas: number;
  readonly alvoGramas: number;
  readonly realGramas: number;
  readonly toleranciaPct: number;
  readonly custoRealCabDia: number;
  readonly custoPlanejadoCabDia: number;
  readonly origemDoCusto: OrigemDoCustoDaTelaDeNutricao;
  readonly situacao: SituacaoDaCategoriaDaTelaDeNutricao;
  readonly lotes: readonly LoteDoFechamentoDaTelaDeNutricao[];
};

export type IngredienteDaSugestaoDaTelaDeNutricao = {
  readonly nome: string;
  readonly deKgPorT: number;
  readonly paraKgPorT: number;
};

export type SugestaoDeAjusteDaTelaDeNutricao = {
  readonly categoriaId: string;
  readonly suplemento: string;
  readonly nucleoGramasPorCabeca: number;
  readonly nucleoDePct: number;
  readonly nucleoParaPct: number;
  readonly versaoNova: number;
  readonly ingredientes: readonly IngredienteDaSugestaoDaTelaDeNutricao[];
};

export type ImpactoDoDocumentoDaTelaDeNutricao = {
  readonly rotulo: string;
  readonly anterior: string;
  readonly nova: string;
  readonly diferenca: string;
};

export type VersaoDoDocumentoDaTelaDeNutricao = {
  readonly versao: number;
  readonly estado: 'rascunho' | 'publicada' | 'entregue';
  readonly titulo: string;
  readonly selo: string;
  readonly detalhe: string;
  readonly visualizacoes: readonly string[];
  readonly mudouAposEntrega: string | null;
};

export type DocumentoDoFechamentoDaTelaDeNutricao = {
  readonly nome: string;
  readonly versaoNova: number;
  readonly vigenteDesde: string;
  readonly consequencia: string;
  readonly impacto: readonly ImpactoDoDocumentoDaTelaDeNutricao[];
  readonly oQueMudou: string;
  readonly gestor: string;
  readonly consultorMarcado: 'sim' | 'nao';
  readonly consultora: string;
  readonly emitidoEm: string;
  readonly linkDeEntrega: string;
  readonly validadeDoLinkDias: number;
  readonly comentarioInicial: string;
  readonly versoes: readonly VersaoDoDocumentoDaTelaDeNutricao[];
};

export type DadosDoFechamentoDaTelaDeNutricao = {
  readonly podeVerReais: 'sim' | 'nao';
  readonly avisoDoPan?: string | null;
  readonly mes: string;
  readonly mesDoFechamento: { readonly ano: number; readonly mes: number };
  readonly dadosAte: string;
  readonly prazoDeEntrega: string;
  readonly diasDoMes: number;
  readonly distribuidoKg: number;
  readonly sacos: number;
  readonly lancamentosAtrasados: number;
  readonly completo: 'sim' | 'nao';
  readonly situacaoDoTotal: SituacaoDaCategoriaDaTelaDeNutricao;
  readonly origemDoCustoDoTotal: OrigemDoCustoDaTelaDeNutricao;
  readonly meses: readonly MesDoFechamentoDaTelaDeNutricao[];
  readonly categorias: readonly CategoriaDoFechamentoDaTelaDeNutricao[];
  readonly sugestao: SugestaoDeAjusteDaTelaDeNutricao | null;
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
};

export type IngredienteDaFormulaDaTelaDeNutricao = {
  readonly insumoFazendaId: string | null;
  readonly nome: string;
  readonly origem: 'catalogo' | 'estoque';
  readonly kgPorT: number;
};

export type VersaoDaFormulaDaTelaDeNutricao = {
  readonly versao: number;
  readonly quando: string;
  readonly motivo: string;
  readonly vigente: 'sim' | 'nao';
};

export type SuplementoDaTelaDeNutricao = {
  readonly id: string;
  readonly nome: string;
  readonly referenciaGramas: number;
  readonly versao: number;
  readonly valeDesde: string;
  readonly lotes: readonly string[];
  readonly usadoEmPanPublicado: 'sim' | 'nao';
  readonly ingredientes: readonly IngredienteDaFormulaDaTelaDeNutricao[];
  readonly versoes: readonly VersaoDaFormulaDaTelaDeNutricao[];
};

export type LoteDaFazendaDaTelaDeNutricao = { readonly id: string; readonly nome: string };

export type InsumoDaFazendaDaTelaDeNutricao = {
  readonly id: string;
  readonly nome: string;
  readonly origem: 'catalogo' | 'estoque';
};

export type DadosDasFormulasDaTelaDeNutricao = {
  readonly consumoPadraoGramas: number;
  readonly suplementos: readonly SuplementoDaTelaDeNutricao[];
  readonly lotesDaFazenda: readonly LoteDaFazendaDaTelaDeNutricao[];
  readonly insumosDaFazenda: readonly InsumoDaFazendaDaTelaDeNutricao[];
};

export type FaseDaDietaDaTelaDeNutricao = {
  readonly nome: string;
  readonly dias: number;
  readonly kgPorCabecaDia: number;
  readonly composicaoPct: Readonly<Record<string, number>>;
};

export type SistemaDaDietaDaTelaDeNutricao = {
  readonly id: string;
  readonly nome: string;
  readonly descricao: string;
  readonly ingredientes: readonly string[];
  readonly fases: readonly FaseDaDietaDaTelaDeNutricao[];
  readonly entradas: number;
  readonly origemDasEntradas: string;
  readonly periodo: string;
  readonly comprarAte: Readonly<Record<string, string>>;
};

export type DadosDaDietaDaTelaDeNutricao = {
  readonly sistemas: readonly SistemaDaDietaDaTelaDeNutricao[];
};

export type GiroDoConfinamentoDaTelaDeNutricao = {
  readonly id: string;
  readonly lote: string;
  readonly retiro: string;
  readonly ano: string;
  readonly currais: string;
  readonly entrada: string;
  readonly saida: string;
  readonly cabecas: number;
  readonly pesoEntradaKg: number;
  readonly pesoSaidaKg: number | null;
  readonly gmdKg: number;
  readonly gdcKg: number | null;
  readonly rendimentoPct: number | null;
  readonly conversao: number | null;
  readonly eficienciaPct: number | null;
  readonly dias: number;
  readonly nutricaoCabDia: number;
  readonly operacionalCabDia: number;
  readonly precoArrobaVenda: number | null;
  readonly custoArroba: number | null;
  readonly lucroCabeca: number | null;
  readonly situacao: 'em-andamento' | 'finalizado';
};

export type DadosDoConfinamentoDaTelaDeNutricao = {
  readonly podeVerReais: 'sim' | 'nao';
  readonly retiros: readonly string[];
  readonly retirosDaFazenda: readonly { readonly id: string; readonly nome: string }[];
  readonly lotes: readonly { readonly id: string; readonly nome: string }[];
  readonly anos: readonly string[];
  readonly precoDaArrobaDeVenda: number;
  readonly giros: readonly GiroDoConfinamentoDaTelaDeNutricao[];
};

export type LeitorDoFechamentoDaTelaDeNutricao = (
  fazendaId: string,
  mes?: { readonly ano: number; readonly mes: number },
) => ReturnType<LeitorDaTela<DadosDoFechamentoDaTelaDeNutricao>>;

export type LeitorNutricao = {
  readonly fechamento: LeitorDoFechamentoDaTelaDeNutricao;
  readonly formulas: LeitorDaTela<DadosDasFormulasDaTelaDeNutricao>;
  readonly dietaPlanejada: LeitorDaTela<DadosDaDietaDaTelaDeNutricao>;
  readonly confinamento: LeitorDaTela<DadosDoConfinamentoDaTelaDeNutricao>;
};
