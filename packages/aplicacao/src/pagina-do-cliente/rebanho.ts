import type { LeitorDaTela } from './portas.ts';

export type SituacaoDoLoteDaTelaDeRebanho = 'enviado' | 'nao-enviado' | 'reversao-pendente' | 'com-problema';

export type LoteDaTelaDeRebanho = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: string;
  readonly pasto: string;
  readonly composicao: string;
  readonly categoria: string;
  readonly criadoEm: string;
  readonly cabecas: number;
  readonly ua: number;
  readonly uaEstimada: 'sim' | 'nao';
  readonly pesoKg: number | null;
  readonly pesagemEm: string | null;
  readonly suplemento: string | null;
  readonly metaGramas: number | null;
  readonly situacao: SituacaoDoLoteDaTelaDeRebanho;
};

export type DadosDosLotesDaTelaDeRebanho = {
  readonly retiros: readonly string[];
  readonly categorias: readonly string[];
  readonly encerrados: number;
  readonly consumoTotalKgDia: number;
  readonly lotes: readonly LoteDaTelaDeRebanho[];
};

export type LinhaDeComposicaoDaTelaDeRebanho = {
  readonly categoria: string;
  readonly sexo: string;
  readonly era: string;
  readonly raca: string;
  readonly cabecas: number;
  readonly pesoKg: number | null;
};

export type CochoDoLoteDaTelaDeRebanho = {
  readonly cocho: string;
  readonly suplemento: string;
  readonly atende: string;
  readonly alvoGramas: number;
  readonly sacos: number;
};

export type IndicadorDoLoteDaTelaDeRebanho = {
  readonly rotulo: string;
  readonly valor: string;
  readonly detalhe: string;
  readonly estimado: 'sim' | 'nao';
};

export type GmdDoLoteDaTelaDeRebanho = {
  readonly rotulo: string;
  readonly detalhe: string;
  readonly valor: string | null;
  readonly semValor: string;
};

export type EventoDoLoteDaTelaDeRebanho = {
  readonly quando: string;
  readonly texto: string;
  readonly alerta: 'sim' | 'nao';
};

export type DetalheDoLoteDaTelaDeRebanho = {
  readonly loteId: string;
  readonly descricao: string;
  readonly indicadores: readonly IndicadorDoLoteDaTelaDeRebanho[];
  readonly composicao: readonly LinhaDeComposicaoDaTelaDeRebanho[];
  readonly naoClassificadas: number;
  readonly aviso: string | null;
  readonly cochos: readonly CochoDoLoteDaTelaDeRebanho[];
  readonly gmd: readonly GmdDoLoteDaTelaDeRebanho[];
  readonly linhaDoTempo: readonly EventoDoLoteDaTelaDeRebanho[];
};

export type DadosDosDetalhesDeLoteDaTelaDeRebanho = {
  readonly detalhes: readonly DetalheDoLoteDaTelaDeRebanho[];
  readonly lotes: readonly LoteDaTelaDeRebanho[];
};

export type IndiceDaProjecaoDaTelaDeRebanho = {
  readonly id: string;
  readonly rotulo: string;
  readonly sufixo: string;
  readonly sugerido: number;
  readonly valor: number;
};

export type CategoriaDaProjecaoDaTelaDeRebanho = {
  readonly nome: string;
  readonly meses: readonly number[];
  readonly movimento: string;
};

export type CelulaAlteradaDaTelaDeRebanho = { readonly categoria: string; readonly mes: number };

export type MovimentoPlanejadoDaTelaDeRebanho = {
  readonly id: string;
  readonly mes: string;
  readonly tipo: string;
  readonly categoria: string;
  readonly cabecas: number;
  readonly pesoKg: number;
  readonly origem: string;
  readonly alterado: 'sim' | 'nao';
  readonly travado: 'sim' | 'nao';
};

export type OrigemDoPontoDaSerieDaTelaDeRebanho = 'real' | 'reprojetado' | 'sem-base';

export type PontoDaSerieDaTelaDeRebanho = {
  readonly mes: string;
  readonly atual: number | null;
  readonly original: number;
  readonly origem: OrigemDoPontoDaSerieDaTelaDeRebanho;
};

export type DadosDaProjecaoDaTelaDeRebanho = {
  readonly documento: string;
  readonly versaoBase: number;
  readonly detalheDaBase: string;
  readonly editando: string;
  readonly ano: number;
  readonly revisao: number;
  readonly meses: readonly string[];
  readonly epocas: readonly ('aguas' | 'seca')[];
  readonly indices: readonly IndiceDaProjecaoDaTelaDeRebanho[];
  readonly categorias: readonly CategoriaDaProjecaoDaTelaDeRebanho[];
  readonly alteradas: readonly CelulaAlteradaDaTelaDeRebanho[];
  readonly movimentos: readonly MovimentoPlanejadoDaTelaDeRebanho[];
  readonly serie: readonly PontoDaSerieDaTelaDeRebanho[];
  readonly mesAtual: number;
  readonly anoOriginal: string;
};

export type LoteEncerradoDaTelaDeRebanho = {
  readonly id: string;
  readonly nome: string;
  readonly pasto: string;
  readonly encerradoEm: string;
  readonly motivo: string;
  readonly zerados: number;
  readonly gmdCicloKg: number | null;
};

export type DadosDosEncerradosDaTelaDeRebanho = {
  readonly encerrados: readonly LoteEncerradoDaTelaDeRebanho[];
};

export type PastoParaCadastroDaTelaDeRebanho = { readonly nome: string; readonly ocupadoPor: string | null };

export type NomeEmUsoDaTelaDeRebanho = { readonly nome: string; readonly lote: string };

export type DadosDoCadastroEmMassaDaTelaDeRebanho = {
  readonly pastos: readonly PastoParaCadastroDaTelaDeRebanho[];
  readonly nomesEmUso: readonly NomeEmUsoDaTelaDeRebanho[];
  readonly categorias: readonly string[];
  readonly sexos: readonly string[];
  readonly racas: readonly string[];
  readonly suplementos: readonly string[];
};

export type TipoDeEventoDoRebanhoDaTelaDeRebanho = 'nascimento' | 'morte' | 'transferencia' | 'ajuste';

export type EnvioDoEventoDaTelaDeRebanho = SituacaoDoLoteDaTelaDeRebanho;

export type EventoDoRebanhoDaTelaDeRebanho = {
  readonly id: string;
  readonly mes: string;
  readonly dia: string;
  readonly tipo: TipoDeEventoDoRebanhoDaTelaDeRebanho;
  readonly lote: string;
  readonly detalhe: string;
  readonly quantidade: number;
  readonly pasto: string;
  readonly registradoPor: string;
  readonly autorId: string;
  readonly envio: EnvioDoEventoDaTelaDeRebanho;
  readonly acao: 'decidir-revisao' | null;
};

export type MesDoHistoricoDaTelaDeRebanho = {
  readonly id: string;
  readonly rotulo: string;
  readonly eventos: number;
  readonly nascimentos: number;
  readonly mortes: number;
};

export type DadosDosHistoricosDaTelaDeRebanho = {
  readonly periodo: string;
  readonly nascimentosMacho: number;
  readonly nascimentosFemea: number;
  readonly mesesComNascimento: number;
  readonly maiorMes: { readonly rotulo: string; readonly nascimentos: number };
  readonly mortesNoPeriodo: number;
  readonly percentualDeMortes: string;
  readonly contagemDeAjustes: number;
  readonly contagemDeTransferencias: number;
  readonly meses: readonly MesDoHistoricoDaTelaDeRebanho[];
  readonly eventos: readonly EventoDoRebanhoDaTelaDeRebanho[];
};

export type TipoDeOperacaoDaTelaDeRebanho = 'Compra' | 'Venda' | 'Abate';

export type OperacaoDeAnimaisDaTelaDeRebanho = {
  readonly id: string;
  readonly data: string;
  readonly ano: string;
  readonly mes: string;
  readonly tipo: TipoDeOperacaoDaTelaDeRebanho;
  readonly lote: string;
  readonly cabecas: number;
  readonly pesoMedioKg: number | null;
  readonly precoArroba: number | null;
  readonly precoPorAnimal: number | null;
  readonly frete: number | null;
  readonly comissao: number | null;
  readonly documento: string;
  readonly aprovada: 'sim' | 'nao';
};

export type PeriodoDasComprasDaTelaDeRebanho = { readonly ano: string | null; readonly rotulo: string };

export type DadosDeComprasEVendasDaTelaDeRebanho = {
  readonly podeVerReais: 'sim' | 'nao';
  readonly periodos: readonly PeriodoDasComprasDaTelaDeRebanho[];
  readonly meses: readonly string[];
  readonly operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[];
};

export type LeitorRebanho = {
  readonly lotes: LeitorDaTela<DadosDosLotesDaTelaDeRebanho>;
  readonly detalhesDeLote: LeitorDaTela<DadosDosDetalhesDeLoteDaTelaDeRebanho>;
  readonly projecao: LeitorDaTela<DadosDaProjecaoDaTelaDeRebanho>;
  readonly encerrados: LeitorDaTela<DadosDosEncerradosDaTelaDeRebanho>;
  readonly cadastroEmMassa: LeitorDaTela<DadosDoCadastroEmMassaDaTelaDeRebanho>;
  readonly historicos: LeitorDaTela<DadosDosHistoricosDaTelaDeRebanho>;
  readonly comprasEVendas: LeitorDaTela<DadosDeComprasEVendasDaTelaDeRebanho>;
};
