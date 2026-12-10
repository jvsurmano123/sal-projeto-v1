import type { GravacaoDaTela } from './planos.ts';
import type { LeitorDaTela } from './portas.ts';

export type PontoDoPoligonoDaTelaDePastagem = readonly [number, number];

export type PastoDaTelaDePastagem = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: string;
  readonly areaHa: number;
  readonly areaEfetivaHa: number;
  readonly capim: string;
  readonly perfilDeCrescimento: string;
  readonly lote: string | null;
  readonly cabecas: number;
  readonly capacidadeUa: number;
  readonly lotacaoUaHa: number | null;
  readonly suporteUaHa: number;
  readonly semPesagem: 'sim' | 'nao';
  readonly vedadoHaDias: number | null;
  readonly ocupadoHaDias: number | null;
  readonly cochos: number;
  readonly condicao: 'boa' | 'media' | 'ruim';
  readonly nivelDeInfestacao: number;
  readonly perfilDeInvasoras: string;
  readonly aguada: string;
  readonly cerca: string;
  readonly condicaoDaCerca: 'boa' | 'regular' | 'ruim';
  readonly poligono: readonly PontoDoPoligonoDaTelaDePastagem[];
};

export type MapaBase = {
  readonly urlDosTiles: string;
  readonly atribuicao: string;
  readonly zoomMinimo: number;
  readonly zoomMaximo: number;
};

export type PedidoDeVedacaoPlanejadaDaTela = {
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: 'vedacao' | 'reforma';
};

export type GravadorDaFichaDoPasto = {
  readonly guardarVedacaoPlanejada: (pedido: PedidoDeVedacaoPlanejadaDaTela) => GravacaoDaTela;
};

export type DadosDoMapaDaTelaDePastagem = {
  readonly mapaBase: MapaBase;
  readonly dadosDe: string;
  readonly avaliacoesDe: string;
  readonly mapaOffline: { readonly baixadoEm: string; readonly tamanho: string };
  readonly epocaDoSuporte: string;
  readonly pastos: readonly PastoDaTelaDePastagem[];
};

export type ExecucaoDeTratoDaTelaDePastagem = {
  readonly pasto: string;
  readonly data: string | null;
  readonly areaFeitaHa: number;
  readonly areaDoPastoHa: number;
  readonly quantidade: number | null;
  readonly lancadoPor: string | null;
};

export type PastoDaOperacaoDeTrato = {
  readonly pastoId: string;
  readonly nome: string;
  readonly areaHa: number;
};

export type InsumoDoTratoDaTelaDePastagem = {
  readonly id: string;
  readonly nome: string;
  readonly unidade: string;
};

export type OperacaoDeTratoDaTelaDePastagem = {
  readonly id: string;
  readonly nome: string;
  readonly produto: string;
  readonly mes: string;
  readonly mesNumero: number;
  readonly pastos: number;
  readonly areaPlanejadaHa: number;
  readonly quantidadePlanejada: number;
  readonly unidade: string;
  readonly insumoId: string;
  readonly doseKgHa: number;
  readonly atrasada: 'sim' | 'nao';
  readonly pastosDoPlano: readonly PastoDaOperacaoDeTrato[];
  readonly execucoes: readonly ExecucaoDeTratoDaTelaDePastagem[];
};

export type DadosDosTratosDaTelaDePastagem = {
  readonly safra: string;
  readonly ano: number;
  readonly mesAtual: number;
  readonly revisao: number | null;
  readonly emRascunho: 'sim' | 'nao';
  readonly plano: {
    readonly titulo: string;
    readonly versao: number;
    readonly vigencia: string;
  };
  readonly insumos: readonly InsumoDoTratoDaTelaDePastagem[];
  readonly pastos: readonly PastoDaOperacaoDeTrato[];
  readonly operacoes: readonly OperacaoDeTratoDaTelaDePastagem[];
};

export type OperacaoDoRascunhoDosTratos = {
  readonly id: string | null;
  readonly nome: string;
  readonly insumoId: string;
  readonly doseKgHa: number;
  readonly mes: number;
  readonly pastos: readonly { readonly pastoId: string; readonly areaHa: number }[];
};

export type PedidoDoRascunhoDosTratos = {
  readonly fazendaId: string;
  readonly ano: number;
  readonly revisao: number;
  readonly operacoes: readonly OperacaoDoRascunhoDosTratos[];
};

export type PedidoDePublicarTratos = {
  readonly fazendaId: string;
  readonly ano: number;
  readonly versaoEsperada: number | null;
};

export type GravadorDosTratos = {
  readonly salvarRascunho: (pedido: PedidoDoRascunhoDosTratos) => GravacaoDaTela;
  readonly publicar: (pedido: PedidoDePublicarTratos) => GravacaoDaTela;
};

export type AreaIntegradaDaTelaDePastagem = {
  readonly id: string;
  readonly nome: string;
  readonly origem: string;
  readonly areaHa: number;
  readonly tipo: string;
  readonly meses: readonly ('pastejo' | 'lavoura' | 'livre')[];
  readonly kgMsPorHa: number;
};

export type PluviometroDaTelaDePastagem = {
  readonly id: string;
  readonly nome: string;
  readonly semLeituraHaDias: number | null;
  readonly anoAtual: readonly (number | null)[];
  readonly mediaHistorica: readonly number[];
  readonly anoAnterior: readonly number[];
};

export type UsoDoMesDaAreaDaTela = 'pastejo' | 'lavoura' | 'livre';

export type AreaIntegradaDaTelaParaGravar = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly origem: string;
  readonly tipo: string;
  readonly areaHa: number;
  readonly kgMsPorHa: number;
  readonly meses: readonly UsoDoMesDaAreaDaTela[];
};

export type ChuvaDaTelaParaRegistrar = {
  readonly fazendaId: string;
  readonly dia: string;
  readonly leituras: readonly { readonly pluviometroId: string; readonly milimetros: number }[];
};

export type GravadorDeAreasEChuva = {
  readonly guardarAreaIntegrada: (pedido: AreaIntegradaDaTelaParaGravar) => GravacaoDaTela;
  readonly registrarChuva: (pedido: ChuvaDaTelaParaRegistrar) => GravacaoDaTela;
};

export type DadosDeAreasEChuvaDaTelaDePastagem = {
  readonly ano: number;
  readonly mesEmAndamento: number;
  readonly dataDeCorte: string;
  readonly anosDaMedia: number;
  readonly areas: readonly AreaIntegradaDaTelaDePastagem[];
  readonly pluviometros: readonly PluviometroDaTelaDePastagem[];
};

export type DadosDaAnaliseDaTelaDePastagem = {
  readonly pastos: readonly PastoDaTelaDePastagem[];
  readonly faixasDaEficiencia: { readonly boa: number; readonly media: number };
  readonly eficienciaDeArea: number | null;
  readonly semAvaliacao: boolean;
};

export type LeitorPastagem = {
  readonly mapa: LeitorDaTela<DadosDoMapaDaTelaDePastagem>;
  readonly tratos: LeitorDaTela<DadosDosTratosDaTelaDePastagem>;
  readonly areasEChuva: LeitorDaTela<DadosDeAreasEChuvaDaTelaDePastagem>;
  readonly analise: LeitorDaTela<DadosDaAnaliseDaTelaDePastagem>;
  readonly gravacaoDosTratos?: GravadorDosTratos;
  readonly gravacaoDeAreasEChuva?: GravadorDeAreasEChuva;
  readonly gravacaoDaFichaDoPasto?: GravadorDaFichaDoPasto;
};
