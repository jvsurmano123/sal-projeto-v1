export type SituacaoDoIndicador = 'ok' | 'warning' | 'danger' | 'estimado' | 'sem_base';

export type IndicadorDoInicio = {
  readonly id: string;
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade: string;
  readonly situacao: SituacaoDoIndicador;
  readonly detalhe: string;
  readonly trecho: string;
};

export type CotacaoDoDia = {
  readonly produto: string;
  readonly preco: number;
  readonly unidade: string;
  readonly variacao: number;
};

export type InicioDaFazenda = {
  readonly aprovacoesPendentes: number;
  readonly entregaNova: string;
  readonly acoesAbertas: number;
  readonly acoesVencidas: number;
  readonly chuvaDiaria: ReadonlyArray<number>;
  readonly chuvaPrevistaMm: number;
  readonly chuvaMediaMm: number;
  readonly indicadores: ReadonlyArray<IndicadorDoInicio>;
  readonly cotacoes: ReadonlyArray<CotacaoDoDia>;
  readonly comentario: { readonly texto: string; readonly autor: string; readonly quando: string };
  readonly entregas: ReadonlyArray<{ readonly id: string; readonly titulo: string; readonly estado: string }>;
};

export type LoteDoRebanho = {
  readonly id: string;
  readonly nome: string;
  readonly pasto: string;
  readonly categoria: string;
  readonly cabecas: number;
  readonly pesoMedioKg: number | null;
};

export type RebanhoDaFazenda = { readonly unidadesAnimais: number; readonly lotes: ReadonlyArray<LoteDoRebanho> };

export type PastoDaFazenda = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: string;
  readonly areaHa: number;
  readonly cabecas: number;
  readonly lotacao: 'ok' | 'warning' | 'danger' | 'vedado' | 'sem_entrega';
  readonly invasoras: number | null;
};

export type PastagemDaFazenda = {
  readonly versaoEntregue: string | null;
  readonly eficienciaPercentual: number;
  readonly pastos: ReadonlyArray<PastoDaFazenda>;
};

export type LoteDaNutricao = {
  readonly id: string;
  readonly lote: string;
  readonly suplemento: string;
  readonly consumoGramas: number;
  readonly alvoGramas: number;
  readonly custoPorCabeca: number;
  readonly situacao: 'ok' | 'warning' | 'danger';
};

export type NutricaoDaFazenda = { readonly demandaDaSemanaKg: number; readonly lotes: ReadonlyArray<LoteDaNutricao> };

export type SistemaDoPlano = {
  readonly id: string;
  readonly nome: string;
  readonly planejado: number;
  readonly realizado: number;
  readonly proximaEtapa: string;
};

export type PlanoTaticoDaFazenda = { readonly vigencia: string; readonly sistemas: ReadonlyArray<SistemaDoPlano> };

export type UrgenciaDoEstoque = 'danger' | 'warning' | 'neutro';

export type CompraPrevista = {
  readonly id: string;
  readonly insumo: string;
  readonly dataLimite: string;
  readonly urgencia: UrgenciaDoEstoque;
  readonly quantidade: string;
  readonly custoEstimado: number;
  readonly diasQueDura: number;
};

export type SaldoDeEstoque = {
  readonly id: string;
  readonly insumo: string;
  readonly deposito: string;
  readonly saldo: string;
  readonly usoPorDia: string | null;
  readonly diasRestantes: number | null;
  readonly duracaoEmTexto: string;
  readonly urgencia: UrgenciaDoEstoque;
  readonly custoMedio: number | null;
  readonly unidadeDoCusto: string;
  readonly ultimaEntrada: string;
};

export type EstoqueDaFazenda = {
  readonly projecao: string;
  readonly desembolsoPeriodo: string;
  readonly desembolsoEstimado: number | null;
  readonly compras: ReadonlyArray<CompraPrevista>;
  readonly saldos: ReadonlyArray<SaldoDeEstoque>;
};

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
