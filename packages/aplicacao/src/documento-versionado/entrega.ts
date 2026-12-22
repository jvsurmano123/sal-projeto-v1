import type {
  DiaDaFazenda,
  Epoca,
  Fuso,
  Instante,
  RelatorioCongelado,
  RelatorioLido,
  RelatorioParaOCliente,
} from '@central/dominio';

export type DocumentoEntregavel = 'carga_suporte' | 'planejamento_alimentar' | 'pan' | 'fechamento_consumo';

export type ModoDaEntrega = 'previa' | 'entrega';

export type OrigemDoPeso = 'pesagem' | 'estimado';

export type FaixaDaLotacao = 'dentro_do_suporte' | 'atencao' | 'acima_do_suporte';

export type PastoNaEntrega = {
  readonly nome: string;
  readonly retiro: string;
  readonly situacao: 'vazio' | 'ocupado' | 'vedado';
  readonly areaEfetivaHa: number;
  readonly cabecas: number | null;
  readonly pesoMedioKg: number | null;
  readonly origemDoPeso: OrigemDoPeso | null;
  readonly cargaKgPvHa: number | null;
  readonly suporteKgPvHa: number | null;
  readonly relacaoCargaSuporte: number | null;
  readonly faixa: FaixaDaLotacao | null;
  readonly recomendacao: string | null;
};

export type FazendaNaLotacao = {
  readonly areaEfetivaHa: number;
  readonly cabecas: number;
  readonly origemDoPeso: OrigemDoPeso;
  readonly cargaKgPvHa: number;
  readonly suporteKgPvHa: number;
  readonly relacaoCargaSuporte: number | null;
  readonly faixa: FaixaDaLotacao;
};

export type LotacaoNaEntrega = {
  readonly tipo: 'carga_suporte';
  readonly epoca: Epoca;
  readonly diaDeReferencia: DiaDaFazenda;
  readonly fazenda: FazendaNaLotacao | null;
  readonly pastos: ReadonlyArray<PastoNaEntrega>;
  readonly recomendacaoGeral: string | null;
};

export type SilagemDoDeficit = {
  readonly deficitKgMs: number;
  readonly toneladas: number;
  readonly hectares: number;
};

export type EpocaNoPlanejamento = {
  readonly epoca: Epoca;
  readonly ofertaKgMs: number;
  readonly demandaKgMs: number;
  readonly saldoKgMs: number;
  readonly origemDoPeso: OrigemDoPeso;
  readonly silagem: SilagemDoDeficit | null;
};

export type LoteNoPlanejamento = {
  readonly nome: string;
  readonly curva: string | null;
  readonly pesoDeSaidaKg: number | null;
};

export type PlanejamentoNaEntrega = {
  readonly tipo: 'planejamento_alimentar';
  readonly ano: number;
  readonly epocas: ReadonlyArray<EpocaNoPlanejamento>;
  readonly lotes: ReadonlyArray<LoteNoPlanejamento>;
  readonly recomendacao: string | null;
};

export type CelulaNaEntrega =
  | { readonly tipo: 'suplemento'; readonly suplemento: string; readonly gramasPorCabecaDia: number }
  | { readonly tipo: 'sem_suplementacao' }
  | { readonly tipo: 'vazia' };

export type MesDaCategoria = { readonly mes: number; readonly cabecas: number; readonly celula: CelulaNaEntrega };

export type CategoriaNoPan = { readonly nome: string; readonly meses: ReadonlyArray<MesDaCategoria> };

export type SuplementoNoPan = {
  readonly nome: string;
  readonly pesoDoSacoKg: number | null;
  readonly custoPorKg: number | null;
  readonly quilos: number;
  readonly sacos: number | null;
  readonly custo: number | null;
};

export type PanNaEntrega = {
  readonly tipo: 'pan';
  readonly ano: number;
  readonly categorias: ReadonlyArray<CategoriaNoPan>;
  readonly suplementos: ReadonlyArray<SuplementoNoPan>;
  readonly custoDoAno: number | null;
  readonly custoPorCabecaNoAno: number | null;
};

export type CategoriaNoFechamento = {
  readonly nome: string;
  readonly suplemento: string;
  readonly cabecas: number;
  readonly alvoGramas: number;
  readonly realGramas: number;
  readonly toleranciaPct: number;
  readonly situacao: 'ok' | 'warning' | 'danger';
  readonly custoRealCabDia: number;
  readonly custoPlanejadoCabDia: number;
  readonly origemDoCusto: 'real' | 'estimado' | 'sem_base';
};

export type FechamentoNaEntrega = {
  readonly tipo: 'fechamento_consumo';
  readonly ano: number;
  readonly mes: number;
  readonly completo: 'sim' | 'nao';
  readonly origemDoCustoDoTotal: 'real' | 'estimado' | 'sem_base';
  readonly distribuidoKg: number;
  readonly situacaoDoTotal: 'ok' | 'warning' | 'danger';
  readonly categorias: ReadonlyArray<CategoriaNoFechamento>;
  readonly comentario: string | null;
};

export type ConteudoDaEntrega = LotacaoNaEntrega | PlanejamentoNaEntrega | PanNaEntrega | FechamentoNaEntrega;

export type PublicacaoDaVersao = {
  readonly vigenteDesde: DiaDaFazenda;
  readonly publicadaEm: Instante;
  readonly publicadaPor: string;
};

export type FazendaDaEntrega = {
  readonly nome: string;
  readonly cliente: string;
  readonly municipio: string | null;
  readonly uf: string | null;
  readonly fuso: Fuso;
};

export type VersaoParaEntrega = {
  readonly id: string;
  readonly numero: number;
  readonly fazenda: FazendaDaEntrega;
  readonly publicacao: PublicacaoDaVersao;
  readonly conteudo: ConteudoDaEntrega;
};

export type VersaoLidaParaEntrega =
  { readonly situacao: 'publicada'; readonly versao: VersaoParaEntrega } | { readonly situacao: 'nao_publicada' };

export type RelatorioDaEntrega = {
  readonly versao: VersaoParaEntrega;
  readonly geradoEm: Instante;
  readonly comentario: string | null;
};

export type EntregaNova = {
  readonly id: string;
  readonly fazendaId: string;
  readonly documentoVersaoId: string;
  readonly entreguePor: string;
  readonly entregueEm: Instante;
  readonly comentario: string | null;
};

export type ArquivoDaEntrega = {
  readonly caminho: string;
  readonly sha256: string;
  readonly bytes: number;
};

export type EntregaRegistrada = EntregaNova & { readonly arquivo: ArquivoDaEntrega };

export type PedidoDeEntrega = { readonly fazendaId: string; readonly versao: number } & (
  | { readonly tipo: 'carga_suporte'; readonly ano: null }
  | { readonly tipo: 'planejamento_alimentar' | 'pan'; readonly ano: number }
);

export type PedidoComComentario = PedidoDeEntrega & { readonly comentario: string | null };

export type PedidoDeEntregaComChave = PedidoComComentario & { readonly entregaId: string };

export type ModoDoPedido = { readonly modo: 'previa' } | { readonly modo: 'entrega'; readonly entregaId: string };

export type ResumoParaEntrega = {
  readonly cliente: string;
  readonly fazenda: string;
  readonly publicadaPor: string;
  readonly publicadaEm: DiaDaFazenda;
};

export type EntregaFeita = { readonly entregaId: string; readonly caminho: string; readonly entregueEm: Instante };

export type FalhaDaEntrega =
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'versao_nao_publicada' }
  | { readonly codigo: 'versao_inexistente' }
  | { readonly codigo: 'sem_conexao' }
  | { readonly codigo: 'falha_no_servidor' };

export type RespostaDoRoteiro = 'ok' | 'atencao' | 'problema';

export type ItemDoRoteiroNaEntrega = {
  readonly item: string;
  readonly resposta: RespostaDoRoteiro | null;
  readonly observacao: string;
};

export type VisitaParaEntrega = {
  readonly id: string;
  readonly fazendaId: string;
  readonly fazenda: FazendaDaEntrega;
  readonly consultor: string;
  readonly dia: DiaDaFazenda;
  readonly objetivo: string;
  readonly relatorio: string;
  readonly roteiro: ReadonlyArray<ItemDoRoteiroNaEntrega>;
  readonly checkoutEm: Instante;
};

export type VisitaLidaParaEntrega =
  { readonly situacao: 'concluida'; readonly visita: VisitaParaEntrega } | { readonly situacao: 'sem_checkout' };

export type RelatorioDaVisitaNaEntrega = {
  readonly visita: VisitaParaEntrega;
  readonly numero: number;
  readonly geradoEm: Instante;
  readonly comentario: string | null;
};

export type EntregaDoRelatorioNova = EntregaNova & {
  readonly visitaId: string;
  readonly documentoId: string;
  readonly numero: number;
};

export type EntregaDoRelatorio = EntregaRegistrada & {
  readonly documentoId: string;
  readonly numero: number;
};

export type FontesDaEntrega = { readonly lido: RelatorioLido; readonly fazenda: FazendaDaEntrega };

export type FotoAberta = {
  readonly id: string;
  readonly jpeg: Uint8Array;
  readonly origem: 'reduzida' | 'original';
};

export type FotoNoPdf = Pick<FotoAberta, 'id' | 'jpeg'>;

export type RelatorioMontadoNaEntrega = {
  readonly relatorio: RelatorioParaOCliente;
  readonly fazenda: FazendaDaEntrega;
  readonly concluidaEm: Instante;
  readonly numero: number;
  readonly geradoEm: Instante;
  readonly comentario: string | null;
  readonly fotos: ReadonlyArray<FotoNoPdf>;
};

export type EntregaDoRelatorioMontado = EntregaDoRelatorioNova & { readonly relatorio: RelatorioCongelado };
