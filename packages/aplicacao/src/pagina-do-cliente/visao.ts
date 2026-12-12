import type { Resultado } from '@central/dominio';
import type { FalhaDaGravacaoDaTela } from './planos.ts';
import type { LeitorDaTela } from './portas.ts';

export type TomDaTelaDeVisao = 'neutro' | 'ok' | 'warning' | 'danger' | 'estimado';

export type DestinoDaTelaDeVisao =
  | 'mapa'
  | 'lotes'
  | 'pan'
  | 'plano-tatico'
  | 'acoes'
  | 'distribuicoes'
  | 'saldos'
  | 'alertas'
  | 'historicos-do-rebanho'
  | 'entregas'
  | 'visitas'
  | 'pastos';

export type NumeroDoBlocoDaTelaDeVisao = {
  readonly id: string;
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade: string | null;
  readonly detalhe: string | null;
  readonly tom: TomDaTelaDeVisao;
  readonly abreDetalhe: 'sim' | 'nao';
  readonly destaque: 'sim' | 'nao';
  readonly emReais: 'sim' | 'nao';
  readonly semReais: Omit<NumeroDoBlocoDaTelaDeVisao, 'semReais'> | null;
};

export type SegmentoDaTelaDeVisao = {
  readonly rotulo: string;
  readonly quantidade: number;
  readonly marca: string;
  readonly tom: 'ok' | 'informativo' | 'danger' | 'vedado';
};

export type GraficoDoBlocoDaTelaDeVisao =
  | {
      readonly tipo: 'faixa';
      readonly titulo: string;
      readonly segmentos: readonly SegmentoDaTelaDeVisao[];
      readonly rodape: string;
    }
  | {
      readonly tipo: 'barras';
      readonly titulo: string;
      readonly barras: readonly { readonly rotulo: string; readonly valor: number }[];
    };

export type LinhaDaListaDaTelaDeVisao = {
  readonly rotulo: string;
  readonly valor: string;
  readonly tom: TomDaTelaDeVisao;
  readonly destino: DestinoDaTelaDeVisao | null;
};

export type BlocoDaTelaDeVisao = {
  readonly id: string;
  readonly titulo: string;
  readonly abrirRotulo: string;
  readonly abrirDestino: DestinoDaTelaDeVisao;
  readonly numeros: readonly NumeroDoBlocoDaTelaDeVisao[];
  readonly grafico: GraficoDoBlocoDaTelaDeVisao | null;
  readonly lista: { readonly titulo: string; readonly linhas: readonly LinhaDaListaDaTelaDeVisao[] } | null;
};

export type NotaDoIndicadorDaTelaDeVisao = {
  readonly id: string;
  readonly visibilidade: 'publica' | 'privada';
  readonly texto: string;
  readonly autor: string;
  readonly data: string;
};

export type ItemDoAntesEDepoisDaTelaDeVisao = {
  readonly rotulo: string;
  readonly antes: string;
  readonly agora: string;
  readonly unidade: string;
  readonly variacao: string;
  readonly tom?: 'ok' | 'danger' | 'neutro';
};

export type LinhaDoDetalheDaTelaDeVisao = {
  readonly pasto: string;
  readonly uaHa: string;
  readonly situacao: string;
  readonly tom: TomDaTelaDeVisao | 'fora';
};

export type DetalheDaLotacaoDaTelaDeVisao = {
  readonly sobretitulo: string;
  readonly titulo: string;
  readonly trilha: readonly string[];
  readonly linhas: readonly LinhaDoDetalheDaTelaDeVisao[];
  readonly total: { readonly rotulo: string; readonly uaHa: string; readonly nota: string };
  readonly historico: string;
};

export type EntregaRecebidaDaTelaDeVisao = {
  readonly titulo: string;
  readonly marca: string;
  readonly tom: 'info' | 'ok';
};

export type DadosDoPbcDaTelaDeVisao = {
  readonly fazenda: string;
  readonly consultora: string;
  readonly cliente: string;
  readonly clima: string;
  readonly periodo: string;
  readonly indiceDeExecucao: {
    readonly valor: number;
    readonly escala: number;
    readonly palavra: string;
    readonly tom: TomDaTelaDeVisao;
    readonly composicao: string;
  };
  readonly antesEDepois: {
    readonly linhaDeBase: string;
    readonly itens: readonly ItemDoAntesEDepoisDaTelaDeVisao[];
  };
  readonly blocos: readonly BlocoDaTelaDeVisao[];
  readonly notas: readonly NotaDoIndicadorDaTelaDeVisao[];
  readonly visoesInternas: readonly {
    readonly rotulo: string;
    readonly valor: string;
    readonly tom: TomDaTelaDeVisao;
  }[];
  readonly entregasRecebidas: readonly EntregaRecebidaDaTelaDeVisao[];
  readonly detalheDaLotacao: DetalheDaLotacaoDaTelaDeVisao;
};

export type TipoDeEventoDaLinhaDoTempoDaTelaDeVisao = 'rebanho' | 'entrega' | 'visita' | 'acao' | 'alerta' | 'pastagem';

export type EventoDaLinhaDoTempoDaTelaDeVisao = {
  readonly id: string;
  readonly dia: string;
  readonly hora: string;
  readonly tipo: TipoDeEventoDaLinhaDoTempoDaTelaDeVisao;
  readonly titulo: string;
  readonly detalhe: string;
  readonly diasAtras: number;
  readonly destino: DestinoDaTelaDeVisao;
  readonly gravidade: 'danger' | 'informativo' | 'ok' | 'neutro';
};

export type DadosDaLinhaDoTempoDaTelaDeVisao = {
  readonly periodos: readonly { readonly dias: number; readonly rotulo: string }[];
  readonly eventos: readonly EventoDaLinhaDoTempoDaTelaDeVisao[];
  readonly regra: string;
};

export type PedidoDaNotaDoPbcDaTelaDeVisao = {
  readonly fazendaId: string;
  readonly indicador: string | null;
  readonly texto: string;
  readonly visibilidade: 'publica' | 'privada';
};

export type PedidoDoPbcEmPdfDaTelaDeVisao = {
  readonly fazendaId: string;
  readonly visao: 'equipe' | 'cliente';
};

export type PbcEmPdfDaTelaDeVisao = { readonly nome: string; readonly pdfEmBase64: string };

export type GravadorDoPbc = {
  readonly registrarNota: (
    pedido: PedidoDaNotaDoPbcDaTelaDeVisao,
  ) => Promise<Resultado<NotaDoIndicadorDaTelaDeVisao, FalhaDaGravacaoDaTela>>;
  readonly exportarPdf: (
    pedido: PedidoDoPbcEmPdfDaTelaDeVisao,
  ) => Promise<Resultado<PbcEmPdfDaTelaDeVisao, FalhaDaGravacaoDaTela>>;
};

export type TotalDoConsolidadoDaTelaDeVisao = {
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade: string | null;
  readonly detalhe: string | null;
  readonly tom: TomDaTelaDeVisao;
};

export type FazendaDoConsolidadoDaTelaDeVisao = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly indice: { readonly valor: string; readonly tom: TomDaTelaDeVisao };
  readonly alertasCriticos: { readonly valor: string; readonly tom: TomDaTelaDeVisao };
  readonly linhaDeBase: string;
  readonly naLotacao: 'sim' | 'nao';
};

export type DadosDoConsolidadoDaTelaDeVisao = {
  readonly cliente: string;
  readonly fazendas: number;
  readonly foraDoConsolidado: string | null;
  readonly totais: readonly TotalDoConsolidadoDaTelaDeVisao[];
  readonly porFazenda: readonly FazendaDoConsolidadoDaTelaDeVisao[];
};

export type LeitorVisao = {
  readonly pbc: LeitorDaTela<DadosDoPbcDaTelaDeVisao>;
  readonly linhaDoTempo: LeitorDaTela<DadosDaLinhaDoTempoDaTelaDeVisao>;
  readonly consolidado?: LeitorDaTela<DadosDoConsolidadoDaTelaDeVisao>;
  readonly gravacaoDoPbc?: GravadorDoPbc;
};
