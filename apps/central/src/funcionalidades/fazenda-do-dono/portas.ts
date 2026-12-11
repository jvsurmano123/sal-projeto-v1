import type { Resultado } from '@central/dominio';
import type { LinkGerado } from '../entrega/portas.ts';
import type {
  AjudaDaFazenda,
  AjustesDaFazenda,
  AvisoDaFazenda,
  DocumentosDaFazenda,
  EntregaRecebida,
  EstoqueDaFazenda,
  EventoDaLinhaDoTempo,
  HistoricoDeDistribuicoes,
  InicioDaFazenda,
  NutricaoDaFazenda,
  PastagemDaFazenda,
  PlanoTaticoDaFazenda,
  PaginaDaBuscaNaFazenda,
  PedidoDaBuscaNaFazenda,
  PreferenciasDaPessoa,
  RebanhoDaFazenda,
  RevisaoDeSincronizacao,
} from './tipos.ts';
import type { ExtratoDeDespesas } from './tiposDasDespesas.ts';

export type ErroDeExemplo = { readonly codigo: string };

export type OrigemDaLeitura = 'banco' | 'exemplo' | 'estatico';

export type LidoDaFazenda<T> = { readonly origem: OrigemDaLeitura; readonly conteudo: T };

export type LeituraDaFazenda<T> = (fazendaId: string) => Promise<Resultado<LidoDaFazenda<T>, ErroDeExemplo>>;

type Leitura<T> = LeituraDaFazenda<T>;

export type ResultadoDoComando = Promise<Resultado<'gravado' | 'exemplo', ErroDeExemplo>>;

export type DecisaoNoServidor = 'aprovado' | 'rejeitado';

export type PedidoDeDecisao = {
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisao: DecisaoNoServidor;
};

export type PedidoDosAjustes = {
  readonly chave: string;
  readonly fazendaId: string;
  readonly pesoDoSacoKg: number | null;
  readonly capacidadeDoVeiculoKg: number | null;
};

export type EventoParaAvaliar = {
  readonly tipo: 'visita' | 'entrega';
  readonly eventoId: string;
  readonly titulo: string;
  readonly quando: string;
};

export type PedidoDaNotaRapida = {
  readonly id: string;
  readonly fazendaId: string;
  readonly eventoTipo: EventoParaAvaliar['tipo'];
  readonly eventoId: string;
  readonly nota: number | null;
};

export type ExemplosDaFazenda = {
  readonly lerInicio: Leitura<InicioDaFazenda>;
  readonly lerRebanho: Leitura<RebanhoDaFazenda>;
  readonly lerPastagem: Leitura<PastagemDaFazenda>;
  readonly lerNutricao: Leitura<NutricaoDaFazenda>;
  readonly lerPlanoTatico: Leitura<PlanoTaticoDaFazenda>;
  readonly lerEstoque: Leitura<EstoqueDaFazenda>;
  readonly lerEntregas: Leitura<ReadonlyArray<EntregaRecebida>>;
  readonly lerRevisoes: Leitura<ReadonlyArray<RevisaoDeSincronizacao>>;
  readonly lerDocumentos: Leitura<DocumentosDaFazenda>;
  readonly lerExtratoDeDespesas: (
    fazendaId: string,
    competencia: string,
  ) => Promise<Resultado<LidoDaFazenda<ExtratoDeDespesas>, ErroDeExemplo>>;
  readonly lerLinhaDoTempo: Leitura<ReadonlyArray<EventoDaLinhaDoTempo>>;
  readonly lerDistribuicoes: Leitura<HistoricoDeDistribuicoes>;
  readonly lerAjuda: Leitura<AjudaDaFazenda>;
  readonly lerBusca: (
    pedido: PedidoDaBuscaNaFazenda,
  ) => Promise<Resultado<LidoDaFazenda<PaginaDaBuscaNaFazenda>, ErroDeExemplo>>;
  readonly lerAvisos: Leitura<ReadonlyArray<AvisoDaFazenda>>;
  readonly lerAjustes: Leitura<AjustesDaFazenda>;
  readonly lerPreferencias: Leitura<PreferenciasDaPessoa>;
  readonly lerEventosParaAvaliar: Leitura<ReadonlyArray<EventoParaAvaliar>>;
  readonly marcarEntregaLida: (entregaId: string) => ResultadoDoComando;
  readonly decidirRevisao: (pedido: PedidoDeDecisao) => ResultadoDoComando;
  readonly salvarAjustes: (pedido: PedidoDosAjustes) => ResultadoDoComando;
  readonly gerarLinkDaEntrega: (entregaId: string) => Promise<Resultado<LinkGerado, ErroDeExemplo>>;
  readonly responderNotaRapida: (pedido: PedidoDaNotaRapida) => ResultadoDoComando;
};
