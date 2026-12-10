import type { LeitorDaTela } from './portas.ts';

export type AberturasDaEntregaDaTelaDeDocumentos = {
  readonly quantidade: number;
  readonly ultima: string | null;
};

export type LinkDaEntregaDaTelaDeDocumentos =
  | { readonly situacao: 'sem_link' }
  | { readonly situacao: 'ativo'; readonly linkId: string; readonly venceEm: string }
  | { readonly situacao: 'vencido'; readonly linkId: string; readonly venceuEm: string }
  | { readonly situacao: 'revogado'; readonly linkId: string };

export type EntregaDaTelaDeDocumentos = {
  readonly id: string;
  readonly pdf?: {
    readonly tipo: 'carga_suporte' | 'planejamento_alimentar' | 'pan';
    readonly ano: number | null;
    readonly versao: number;
  };
  readonly nome: string;
  readonly versao: string;
  readonly entregueEm: string;
  readonly aberturas: AberturasDaEntregaDaTelaDeDocumentos;
  readonly link: LinkDaEntregaDaTelaDeDocumentos;
  readonly situacao: 'entregue' | 'mudou' | 'substituida';
  readonly textoDaSituacao: string;
};

export type VersaoDeEntregaDaTelaDeDocumentos = {
  readonly versao: string;
  readonly texto: string;
  readonly detalhes: readonly string[];
};

export type RascunhoDeEntregaDaTelaDeDocumentos = {
  readonly titulo: string;
  readonly paginas: number;
  readonly comentario: string;
  readonly validadeEmDias: number;
  readonly canais: readonly string[];
  readonly versoes: readonly VersaoDeEntregaDaTelaDeDocumentos[];
};

export type DadosDasEntregasDaTelaDeDocumentos = {
  readonly ano: number;
  readonly totalNoAno: number;
  readonly entregas: readonly EntregaDaTelaDeDocumentos[];
  readonly rascunho: RascunhoDeEntregaDaTelaDeDocumentos;
};

export type CategoriaDoCofreDaTelaDeDocumentos = {
  readonly id: string;
  readonly rotulo: string;
  readonly quantidade: number;
};

export type DocumentoDoCofreDaTelaDeDocumentos = {
  readonly id: string;
  readonly nome: string;
  readonly categoria: string;
  readonly validade: string;
  readonly ligadoA: string | null;
  readonly situacao: 'vence' | 'em-dia' | 'usada';
  readonly textoDaSituacao: string;
};

export type DadosDoCofreDaTelaDeDocumentos = {
  readonly categorias: readonly CategoriaDoCofreDaTelaDeDocumentos[];
  readonly documentos: readonly DocumentoDoCofreDaTelaDeDocumentos[];
  readonly janelaDeVencimentoEmDias: number;
};

export type SecaoDoDossieDaTelaDeDocumentos = {
  readonly id: string;
  readonly rotulo: string;
  readonly marcada: 'sim' | 'nao';
  readonly origem: 'fazenda' | 'privada';
};

export type DadosDoDossieDaTelaDeDocumentos = {
  readonly periodos: readonly string[];
  readonly secoes: readonly SecaoDoDossieDaTelaDeDocumentos[];
  readonly paginas: number;
  readonly loteSemPesagem: number;
};

export type DadosDaRetrospectivaDaTelaDeDocumentos = {
  readonly ano: number;
  readonly fazenda: string;
  readonly cabecasNoInicio: number;
  readonly cabecasNoFim: number;
  readonly abates: number;
  readonly desvioDoPlanoPercentual: number;
  readonly lotacaoUaPorHa: number;
  readonly lotesSemPesagem: number;
  readonly fechamentoDoAno: string;
  readonly proximosPassos: readonly string[];
};

export type LeitorDocumentos = {
  readonly entregas: LeitorDaTela<DadosDasEntregasDaTelaDeDocumentos>;
  readonly cofre: LeitorDaTela<DadosDoCofreDaTelaDeDocumentos>;
  readonly dossie: LeitorDaTela<DadosDoDossieDaTelaDeDocumentos>;
  readonly retrospectiva: LeitorDaTela<DadosDaRetrospectivaDaTelaDeDocumentos>;
};
