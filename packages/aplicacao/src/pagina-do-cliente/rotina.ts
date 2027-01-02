import type { LeitorDaTela } from './portas.ts';

export type RelatorioDaVisitaDaTelaDeRotina = {
  readonly situacao: 'agendada' | 'rascunho' | 'entregue';
  readonly texto: string;
};

export type VisitaDaTelaDeRotina = {
  readonly id: string;
  readonly data: string;
  readonly tipo: string;
  readonly quem: string;
  readonly relatorio: RelatorioDaVisitaDaTelaDeRotina;
  readonly resultado: string | null;
  readonly falha?: 'ilegivel';
};

export type DadosDasVisitasDaTelaDeRotina = { readonly visitas: readonly VisitaDaTelaDeRotina[] };

export type AcaoDaTelaDeRotina = {
  readonly id: string;
  readonly situacao: 'atrasada' | 'vence' | 'andamento' | 'aberta';
  readonly rotuloDaSituacao: string;
  readonly titulo: string;
  readonly responsavel: string;
  readonly prazo: string;
};

export type DadosDasAcoesDaTelaDeRotina = {
  readonly acoes: readonly AcaoDaTelaDeRotina[];
  readonly concluidasNoAno: number;
};

export type AlertaDaTelaDeRotina = {
  readonly id: string;
  readonly gravidade: 'danger' | 'warning' | 'offline';
  readonly rotulo: string;
  readonly texto: string;
  readonly acoes: readonly string[];
};

export type DadosDosAlertasDaTelaDeRotina = { readonly alertas: readonly AlertaDaTelaDeRotina[] };

export type LadoDoConflitoDaTelaDeRotina = {
  readonly titulo: string;
  readonly sacos: number;
  readonly kg: number;
  readonly linhas: readonly string[];
};

export type ComparacaoDaTelaDeRotina = {
  readonly sobretitulo: string;
  readonly titulo: string;
  readonly aparelho: LadoDoConflitoDaTelaDeRotina;
  readonly sistema: LadoDoConflitoDaTelaDeRotina;
  readonly explicacao: string;
  readonly quemDecide: string;
};

export type ItemDeRevisaoDaTelaDeRotina = {
  readonly id: string;
  readonly tipo: 'conflito' | 'nao-registrada';
  readonly rotulo: string;
  readonly titulo: string;
  readonly apoio: string;
  readonly comparacao: ComparacaoDaTelaDeRotina | null;
  readonly aviso: string | null;
  readonly acoesDoAviso: readonly string[];
  readonly ajuste?: AjusteDaRevisaoDaTelaDeRotina | null;
};

export type AjusteDaRevisaoDaTelaDeRotina = {
  readonly sacos: number;
  readonly payload: Readonly<Record<string, unknown>>;
};

export type DadosDasRevisoesDaTelaDeRotina = {
  readonly itens: readonly ItemDeRevisaoDaTelaDeRotina[];
  readonly resolvidasEm30Dias: number;
};

export type SugestaoDaTelaDeRotina = {
  readonly id: string;
  readonly origem: 'regra' | 'ia';
  readonly rotuloDaOrigem: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly destaque: string;
  readonly sugestaoRotulo: string;
  readonly sugestaoTexto: string;
  readonly acaoPrincipal: string;
  readonly acoesSecundarias: readonly string[];
  readonly situacao?: 'aberta' | 'sugerida' | 'recusada';
  readonly pedeValor?: 'sim' | 'nao';
  readonly motivoDaFazenda?: string | null;
};

export type LancamentoParaMarcarDaTelaDeRotina = {
  readonly id: string;
  readonly rotulo: string;
};

export type DadosDasSugestoesDaTelaDeRotina = {
  readonly sugestoes: readonly SugestaoDaTelaDeRotina[];
  readonly lancamentosParaMarcar?: readonly LancamentoParaMarcarDaTelaDeRotina[];
};

export type LancamentoDeDistribuicaoDaTelaDeRotina = {
  readonly id: string;
  readonly data: string;
  readonly registradoEm?: string;
  readonly retiro: string;
  readonly pasto: string;
  readonly lote?: string | null;
  readonly loteId?: string | null;
  readonly cabecas?: number | null;
  readonly metaEmGramas?: number | null;
  readonly pesoDoSacoKg?: number | null;
  readonly pesoKg?: number | null;
  readonly noMapa: 'sim' | 'nao';
  readonly sacosAntes: number | null;
  readonly sacosAdicionados: number;
  readonly sacosNoCocho?: number;
  readonly sacosNoReservatorio?: number;
  readonly reservatorio: string | null;
  readonly qualidade: 'boa' | 'ruim' | null;
  readonly envio: 'enviado' | 'aparelho' | 'revisao';
  readonly autor?: string;
};

export type MetaDoLoteDaRotina = { readonly gramasPorCabeca: number; readonly origem: 'pan' | 'referencia' };

export type DadosDoHistoricoDeDistribuicoesDaTelaDeRotina = {
  readonly periodo: string;
  readonly inicio?: string;
  readonly fim?: string;
  readonly diasDoPeriodo?: number;
  readonly metasPorLote?: Readonly<Record<string, MetaDoLoteDaRotina>>;
  readonly animaisDiaPorLote?: Readonly<Record<string, number>>;
  readonly retiros: readonly string[];
  readonly kgPorSaco: number;
  readonly sacosNoPeriodo: number;
  readonly lancamentosNoFiltro: number;
  readonly pastosNoTotal: number;
  readonly pastosSemDistribuicao: readonly string[];
  readonly atualizadoHaMinutos: number;
  readonly lancamentos: readonly LancamentoDeDistribuicaoDaTelaDeRotina[];
  readonly anterioresDoReservatorio?: readonly LancamentoDeDistribuicaoDaTelaDeRotina[];
};

export type LeitorRotina = {
  readonly visitas: LeitorDaTela<DadosDasVisitasDaTelaDeRotina>;
  readonly acoes: LeitorDaTela<DadosDasAcoesDaTelaDeRotina>;
  readonly alertas: LeitorDaTela<DadosDosAlertasDaTelaDeRotina>;
  readonly revisoes: LeitorDaTela<DadosDasRevisoesDaTelaDeRotina>;
  readonly sugestoes: LeitorDaTela<DadosDasSugestoesDaTelaDeRotina>;
  readonly distribuicoes: LeitorDaTela<DadosDoHistoricoDeDistribuicoesDaTelaDeRotina>;
};
