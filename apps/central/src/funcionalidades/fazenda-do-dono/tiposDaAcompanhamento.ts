export type TipoDeEntrega = 'PAN' | 'Fechamento' | 'Relatório' | 'Retrospectiva';

export type NumeroDaEntrega = {
  readonly rotulo: string;
  readonly valor: string;
  readonly complemento: string;
  readonly dinheiro: 'sim' | 'nao';
};

export type EntregaRecebida = {
  readonly id: string;
  readonly titulo: string;
  readonly tipo: TipoDeEntrega;
  readonly periodo: string;
  readonly autora: string;
  readonly detalhe: string;
  readonly versao: number;
  readonly vigente: 'sim' | 'nao';
  readonly nova: 'sim' | 'nao';
  readonly lidaEm: string | null;
  readonly arquivo?: string;
  readonly resumo: string;
  readonly comentario: string;
  readonly numeros: ReadonlyArray<NumeroDaEntrega>;
};

export type LadoDoConflito = { readonly rotulo: string; readonly valor: string; readonly quando: string };

export type DecisaoDaRevisao = 'A' | 'B' | 'dois';

export type OpcaoDaRevisao = {
  readonly decisao: DecisaoDaRevisao;
  readonly destaque: string | null;
  readonly texto: string;
};

export type RevisaoDeSincronizacao = {
  readonly id: string;
  readonly titulo: string;
  readonly quando: string;
  readonly detalhe: string | null;
  readonly tituloDaPrevia: string;
  readonly antesValor: string;
  readonly antesLocal: string;
  readonly ladoA: LadoDoConflito;
  readonly ladoB: LadoDoConflito;
  readonly impacto: string;
  readonly opcoes: ReadonlyArray<OpcaoDaRevisao>;
  readonly quemTambemResolve: string;
};

export type DocumentoDaFazenda = {
  readonly id: string;
  readonly nome: string;
  readonly ligacao: string | null;
  readonly tipo: string;
  readonly validade: string | null;
  readonly situacao: 'em_dia' | 'vence' | 'vencido';
  readonly diasParaVencer: number | null;
};

export type SecaoDoDossie = {
  readonly rotulo: string;
  readonly padrao: 'sim' | 'nao';
  readonly dinheiro: 'sim' | 'nao';
};

export type DocumentosDaFazenda = {
  readonly documentos: ReadonlyArray<DocumentoDaFazenda>;
  readonly finalidadeDoDossie: string;
  readonly periodoDoDossie: string;
  readonly secoesDoDossie: ReadonlyArray<SecaoDoDossie>;
};

export type CategoriaDaLinha = 'rebanho' | 'entrega' | 'visita' | 'acao' | 'alerta';

export type TomDoEvento = 'entrega' | 'ok' | 'warning' | 'danger' | 'chuva';

export type EventoDaLinhaDoTempo = {
  readonly id: string;
  readonly dia: string;
  readonly hora: string;
  readonly categoria: CategoriaDaLinha;
  readonly tom: TomDoEvento;
  readonly titulo: string;
  readonly detalhe: string;
  readonly emRevisao: string | null;
};

export type DistribuicaoLancada = {
  readonly id: string;
  readonly dia: string;
  readonly registradoEm?: string;
  readonly pasto: string;
  readonly retiro: string;
  readonly sacos: number;
  readonly sacosNoCocho?: number;
  readonly sacosNoReservatorio?: number;
  readonly sacosAntes?: number | null;
  readonly lote?: string | null;
  readonly loteId?: string | null;
  readonly cabecas?: number | null;
  readonly metaEmGramas?: number | null;
  readonly pesoDoSacoKg?: number | null;
  readonly pesoKg?: number | null;
  readonly cocho: 'boa' | 'ruim' | 'sem_dado';
  readonly sobraAntes: 'sim' | 'nao' | 'sem_dado';
  readonly local: string;
  readonly localAlerta: 'sim' | 'nao';
  readonly lancadoPor: string;
  readonly envio: 'enviado' | 'aguardando' | 'problema';
};

import type { MetaDoLote } from './tiposDaMeta.ts';

export type { MetaDoLote, OrigemDaMetaDoLote } from './tiposDaMeta.ts';

export type HistoricoDeDistribuicoes = {
  readonly periodo: string;
  readonly diasDoPeriodo?: number;
  readonly metasPorLote?: Readonly<Record<string, MetaDoLote>>;
  readonly animaisDiaPorLote?: Readonly<Record<string, number>>;
  readonly inicio?: string;
  readonly fim?: string;
  readonly retiros: ReadonlyArray<string>;
  readonly pastosAtendidos: number;
  readonly pastosTotal: number;
  readonly pastosSemDistribuicao: ReadonlyArray<string>;
  readonly pesoDoSacoKg: number | null;
  readonly atualizadoAs: string;
  readonly totalDeLancamentos: number;
  readonly totalDeSacos: number;
  readonly lancamentosPorDia: string;
  readonly lancamentosComCochoRuim: number;
  readonly lancamentos: ReadonlyArray<DistribuicaoLancada>;
};

export type PerguntaDeAjuda = { readonly pergunta: string; readonly resposta: string };

export type CategoriaDeAjuda = {
  readonly id: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly contagem: string;
};

export type AjudaDaFazenda = {
  readonly categorias: ReadonlyArray<CategoriaDeAjuda>;
  readonly perguntas: ReadonlyArray<PerguntaDeAjuda>;
  readonly consultora: string;
};

export type ResultadoDeBusca = {
  readonly id: string;
  readonly tipo: 'lote' | 'pasto' | 'entrega' | 'documento';
  readonly titulo: string;
  readonly contexto: string;
};

export type PedidoDaBuscaNaFazenda = {
  readonly fazendaId: string;
  readonly termo: string;
  readonly tipos: ReadonlyArray<ResultadoDeBusca['tipo']>;
  readonly deslocamento: number;
};

export type PaginaDaBuscaNaFazenda = {
  readonly resultados: ReadonlyArray<ResultadoDeBusca>;
  readonly total: number;
};

export type AvisoDaFazenda = {
  readonly id: string;
  readonly gravidade: 'danger' | 'conflict' | 'warning' | 'info';
  readonly titulo: string;
  readonly texto: string;
  readonly quando: string;
};

export type AjustesDaFazenda = {
  readonly versao: number;
  readonly pesoDoSacoKg: number | null;
  readonly capacidadeDoVeiculoKg: number | null;
};

export type PreferenciasDaPessoa = { readonly iniciais: string; readonly pendentes: number | null };
