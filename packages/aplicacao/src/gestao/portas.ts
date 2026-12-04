import type {
  AcaoDoPlano,
  ComandoDaCarteira,
  ComandoDaSatisfacao,
  AlertaDaFazenda,
  ComandoDaAcao,
  ComandoDaEquipe,
  ComandoDaVisita,
  ComandoDoAlerta,
  ComandoDoContrato,
  ComandoDoPedido,
  Contrato,
  PedidoDeAprovacao,
  PessoaDaFazenda,
  Resultado,
  Visita,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';

export type FalhaDaGravacaoDaGestao =
  | FalhaDeConexao
  | { readonly codigo: 'chave_reutilizada' }
  | { readonly codigo: 'registro_desatualizado' }
  | { readonly codigo: 'registro_recusado' };

export type GravacaoDaGestao<T> = {
  readonly chave: string;
  readonly autorId: string;
  readonly versaoEsperada: number;
  readonly comando: object;
  readonly registro: T;
};

export type RepositorioDaGestao<T> = {
  readonly ler: (id: string) => Leitura<T | null>;
  readonly jaGravou: (chave: string) => Leitura<'ja_gravou' | 'nova'>;
  readonly guardar: (gravacao: GravacaoDaGestao<T>) => Promise<Resultado<null, FalhaDaGravacaoDaGestao>>;
};

export type FalhaDoPedidoDeGestao =
  | FalhaDeConexao
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'registro_desatualizado' }
  | { readonly codigo: 'recusado'; readonly motivo: string };

export type EnvioDaGestao = Promise<Resultado<null, FalhaDoPedidoDeGestao>>;

type ComAlvo<C> = { readonly chave: string; readonly id: string; readonly comando: C };

export type CanalDaGestao = {
  readonly enviarAcao: (pedido: ComAlvo<ComandoDaAcao>) => EnvioDaGestao;
  readonly enviarAlerta: (pedido: ComAlvo<ComandoDoAlerta>) => EnvioDaGestao;
  readonly enviarVisita: (pedido: ComAlvo<ComandoDaVisita>) => EnvioDaGestao;
  readonly enviarAprovacao: (pedido: ComAlvo<ComandoDoPedido>) => EnvioDaGestao;
  readonly enviarEquipe: (pedido: ComAlvo<ComandoDaEquipe>) => EnvioDaGestao;
  readonly enviarContrato: (pedido: ComAlvo<ComandoDoContrato>) => EnvioDaGestao;
  readonly enviarSatisfacao: (pedido: ComAlvo<ComandoDaSatisfacao>) => EnvioDaGestao;
  readonly enviarCarteira: (pedido: ComAlvo<ComandoDaCarteira>) => EnvioDaGestao;
  readonly decidirLancamento?: (pedido: ComAlvo<ComandoDeDecidirLancamentoDaGestao>) => EnvioDaGestao;
  readonly decidirSugestao?: (pedido: ComAlvo<ComandoDeDecidirSugestao>) => EnvioDaGestao;
  readonly gerirRetiro?: (pedido: ComAlvo<ComandoDeGerirRetiro>) => EnvioDaGestao;
  readonly enviarPasto?: (pedido: ComAlvo<ComandoDePasto>) => EnvioDaGestao;
  readonly inativarPastos?: (pedido: ComAlvo<ComandoDeInativarPastoDaGestao>) => EnvioDaGestao;
  readonly guardarGeometria?: (pedido: ComAlvo<ComandoDeGuardarGeometria>) => EnvioDaGestao;
};

export type ComandoDeGerirRetiro =
  | { readonly tipo: 'criar'; readonly fazendaId: string; readonly nome: string }
  | { readonly tipo: 'inativar'; readonly fazendaId: string };

export type ComandoDePasto = {
  readonly fazendaId: string;
  readonly retiroId: string;
  readonly nome: string;
  readonly areaHa: number;
};

export type ComandoDeGuardarGeometria = {
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly geometria: unknown;
};

export type ComandoDeInativarPastoDaGestao = {
  readonly fazendaId: string;
  readonly pastoIds: ReadonlyArray<string>;
};

export type ComandoDeDecidirSugestao = {
  readonly decisao: 'aceita' | 'recusada';
  readonly motivo: string | null;
};

export type ComandoDeDecidirLancamentoDaGestao = {
  readonly fazendaId: string;
  readonly decisao: 'aprovado' | 'rejeitado';
  readonly motivo: string | null;
};

export type NomeNaFazenda = { readonly usuarioId: string; readonly nome: string; readonly papel: string };

export type ContratoLido = Omit<Contrato, 'mensalidade'> & { readonly mensalidade: number | null };

export type LeitorDaGestao = {
  readonly lerAcoes: (filtro: FiltroDaFazenda) => Leitura<ReadonlyArray<AcaoDoPlano>>;
  readonly lerAlertas: () => Leitura<ReadonlyArray<AlertaDaFazenda>>;
  readonly lerVisitas: (periodo: PeriodoDasVisitas) => Leitura<ReadonlyArray<Visita>>;
  readonly lerVisita: (id: string) => Leitura<Visita | null>;
  readonly lerPedidos: (fazendaId: string) => Leitura<ReadonlyArray<PedidoDeAprovacao>>;
  readonly lerLancamentosAguardando?: (fazendaId: string) => Leitura<ReadonlyArray<PedidoDeAprovacao>>;
  readonly lerEquipe: (fazendaId: string) => Leitura<ReadonlyArray<PessoaDaFazenda>>;
  readonly lerNomes: (fazendaId: string) => Leitura<ReadonlyArray<NomeNaFazenda>>;
  readonly lerRetiros: (fazendaId: string) => Leitura<ReadonlyArray<{ readonly id: string; readonly nome: string }>>;
  readonly lerContratos: () => Leitura<ReadonlyArray<ContratoLido>>;
};

export type FiltroDaFazenda = { readonly fazendaId: string | null };
export type PeriodoDasVisitas = { readonly inicio: string; readonly fim: string };
