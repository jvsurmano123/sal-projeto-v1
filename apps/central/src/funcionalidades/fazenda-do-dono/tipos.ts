export type SituacaoDoIndicador = 'ok' | 'warning' | 'danger' | 'estimado' | 'sem_base';

export type MapaBase = {
  readonly urlDosTiles: string;
  readonly atribuicao: string;
  readonly zoomMinimo: number;
  readonly zoomMaximo: number;
};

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
  readonly areaHa: number | null;
  readonly cabecas: number;
  readonly lotacao: 'ok' | 'warning' | 'danger' | 'vedado' | 'sem_base';
  readonly invasoras: number | null;
  readonly poligono: ReadonlyArray<readonly [number, number]>;
};

export type PastagemDaFazenda = {
  readonly eficienciaPercentual: number;
  readonly pastos: ReadonlyArray<PastoDaFazenda>;
  readonly mapaBase: MapaBase;
};

export type LoteDaNutricao = {
  readonly id: string;
  readonly lote: string;
  readonly suplemento: string;
  readonly consumoGramas: number | null;
  readonly alvoGramas: number | null;
  readonly custoPorCabeca: number | null;
  readonly situacao: 'ok' | 'warning' | 'danger' | 'sem_base';
};

export type NutricaoDaFazenda = {
  readonly demandaDaSemanaKg: number | null;
  readonly diasDeConsumo: number;
  readonly lotes: ReadonlyArray<LoteDaNutricao>;
};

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
  readonly custoEstimado: number | null;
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

export type {
  AjudaDaFazenda,
  AjustesDaFazenda,
  AvisoDaFazenda,
  CategoriaDaLinha,
  CategoriaDeAjuda,
  DecisaoDaRevisao,
  DistribuicaoLancada,
  DocumentoDaFazenda,
  DocumentosDaFazenda,
  EntregaRecebida,
  EventoDaLinhaDoTempo,
  HistoricoDeDistribuicoes,
  LadoDoConflito,
  NumeroDaEntrega,
  OpcaoDaRevisao,
  PaginaDaBuscaNaFazenda,
  PedidoDaBuscaNaFazenda,
  PerguntaDeAjuda,
  PreferenciasDaPessoa,
  ResultadoDeBusca,
  RevisaoDeSincronizacao,
  SecaoDoDossie,
  TipoDeEntrega,
  TomDoEvento,
} from './tiposDaAcompanhamento.ts';
