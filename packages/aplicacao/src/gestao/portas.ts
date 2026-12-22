import type {
  AcaoDoPlano,
  ComandoDaCarteira,
  ComandoDaSatisfacao,
  AlertaDaFazenda,
  ComandoDaAcao,
  ComandoDaEquipe,
  ComandoDaEquipeMaxima,
  ComandoDaVisita,
  ComandoDoAlerta,
  ComandoDoComentario,
  ComandoDoContrato,
  ComandoDoPedido,
  ComentarioDaAcao,
  Contrato,
  PedidoDeAprovacao,
  PessoaDaFazenda,
  Resultado,
  Visita,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';
import type { HistoricoDoContrato, PdfDoContratoParaEnviar } from './arquivoDoContrato.ts';
import type { CarteiraLiberada } from '../equipe-maxima/portas.ts';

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

export type EnvioDaEquipeMaxima = Promise<Resultado<CarteiraLiberada, FalhaDoPedidoDeGestao>>;

type ComAlvo<C> = { readonly chave: string; readonly id: string; readonly comando: C };

export type PedidoDeDecisaoDaDespesa = {
  readonly chave: string;
  readonly despesaId: string;
  readonly tipo: 'aprovar' | 'recusar';
  readonly motivo?: string;
};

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
  readonly agirNaSugestao?: (pedido: ComAlvo<ComandoDaSugestaoDoConsultor>) => EnvioDaGestao;

  readonly decidirDespesa: (pedido: PedidoDeDecisaoDaDespesa) => EnvioDaGestao;
  readonly gerirRetiro?: (pedido: ComAlvo<ComandoDeGerirRetiro>) => EnvioDaGestao;
  readonly enviarPasto?: (pedido: ComAlvo<ComandoDePasto>) => EnvioDaGestao;
  readonly inativarPastos?: (pedido: ComAlvo<ComandoDeInativarPastoDaGestao>) => EnvioDaGestao;
  readonly guardarGeometria?: (pedido: ComAlvo<ComandoDeGuardarGeometria>) => EnvioDaGestao;
  readonly gerirEstrutura?: (pedido: ComAlvo<ComandoDaEstrutura>) => EnvioDaGestao;
  readonly definirCapatazes?: (pedido: ComAlvo<ComandoDeCapatazes>) => EnvioDaGestao;
  readonly definirCapacidadeECustoHora?: (pedido: ComAlvo<ComandoDeCapacidadeECustoHora>) => EnvioDaGestao;
  readonly enviarPdfDoContrato?: (pedido: PdfDoContratoParaEnviar) => EnvioDaGestao;
  readonly baixarPdfDoContrato?: (caminho: string) => Leitura<Uint8Array>;
  readonly gerirEquipeMaxima?: (pedido: ComAlvo<ComandoDaEquipeMaxima>) => EnvioDaEquipeMaxima;
  readonly gerirRegiao?: (pedido: ComAlvo<ComandoDaRegiao>) => EnvioDaGestao;
  readonly enviarComentario?: (pedido: ComAlvo<ComandoDoComentario>) => EnvioDaGestao;
};

export type ComandoDaRegiao = { readonly tipo: 'criar' | 'renomear'; readonly nome: string };

export type ComandoDeCapacidadeECustoHora = {
  readonly tipo: 'capacidade' | 'custo_hora';
  readonly valor: number;
  readonly vigenteDesde: string;
};

export type ComandoDeGerirRetiro =
  | { readonly tipo: 'criar'; readonly fazendaId: string; readonly nome: string }
  | { readonly tipo: 'editar'; readonly fazendaId: string; readonly nome: string }
  | { readonly tipo: 'inativar'; readonly fazendaId: string };

export type ComandoDePasto = {
  readonly fazendaId: string;
  readonly retiroId: string;
  readonly nome: string;
  readonly areaHa: number;
  readonly areaCalculadaHa?: number | null;
  readonly valeACalculada?: boolean;
  readonly pastoId: string | null;
  readonly modo: 'cadastrar' | 'alterar';
};

export type ComandoDaEstrutura =
  | {
      readonly tipo: 'salvar_sistema_de_terminacao';
      readonly fazendaId: string;
      readonly nome: string;
      readonly modo: 'criar' | 'editar';
    }
  | { readonly tipo: 'inativar_sistema_de_terminacao'; readonly fazendaId: string }
  | {
      readonly tipo: 'salvar_curral';
      readonly fazendaId: string;
      readonly retiroId: string;
      readonly sistemaDeTerminacaoId: string | null;
      readonly nome: string;
      readonly modo: 'criar' | 'editar';
    }
  | { readonly tipo: 'inativar_curral'; readonly fazendaId: string }
  | {
      readonly tipo: 'salvar_cocho';
      readonly fazendaId: string;
      readonly pastoId: string;
      readonly nome: string;
      readonly principal: boolean;
      readonly modo: 'criar' | 'editar';
    }
  | { readonly tipo: 'inativar_cocho'; readonly fazendaId: string }
  | {
      readonly tipo: 'salvar_pluviometro';
      readonly fazendaId: string;
      readonly retiroId: string;
      readonly nome: string;
      readonly modo: 'criar' | 'editar';
    }
  | { readonly tipo: 'inativar_pluviometro'; readonly fazendaId: string };

export type ComandoDeCapatazes = {
  readonly fazendaId: string;
  readonly usuarioIds: ReadonlyArray<string>;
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
  readonly fazendaId: string;
  readonly decisao: 'aceita' | 'recusada';
  readonly motivo: string | null;
};

export type ComandoDaSugestaoDoConsultor =
  | { readonly tipo: 'sugerir'; readonly fazendaId: string; readonly sacos: number | null }
  | { readonly tipo: 'descartar'; readonly fazendaId: string; readonly motivo: string }
  | { readonly tipo: 'marcar'; readonly fazendaId: string; readonly sacos: number; readonly motivo: string };

export type SugestaoParaAFazenda = {
  readonly id: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly sugestao: string;
  readonly situacao: 'sugerida' | 'aceita' | 'recusada';
  readonly sugeridoPor: string | null;
  readonly decididoPor: string | null;
  readonly decididoEm: string | null;
  readonly motivo: string | null;
};

export type ComandoDeDecidirLancamentoDaGestao = {
  readonly fazendaId: string;
  readonly decisao: 'aprovado' | 'rejeitado' | 'ajustado';
  readonly motivo: string | null;
  readonly payloadAjustado?: Readonly<Record<string, unknown>> | undefined;
};

export type NomeNaFazenda = { readonly usuarioId: string; readonly nome: string; readonly papel: string };

export type ContratoLido = Omit<Contrato, 'mensalidade'> & { readonly mensalidade: number | null };

export type VisitaIlegivel = Pick<Visita, 'id' | 'fazendaId' | 'dia' | 'hora'>;

export type FalhaAoLerVisita = FalhaDeConexao | { readonly codigo: 'visita_ilegivel' };

export type VisitasDoPeriodo = {
  readonly visitas: ReadonlyArray<Visita>;
  readonly ilegiveis: ReadonlyArray<VisitaIlegivel>;
};

export type LeitorDaGestao = {
  readonly lerAcoes: (filtro: FiltroDaFazenda) => Leitura<ReadonlyArray<AcaoDoPlano>>;
  readonly lerAlertas: () => Leitura<ReadonlyArray<AlertaDaFazenda>>;
  readonly lerVisitas: (periodo: PeriodoDasVisitas) => Leitura<VisitasDoPeriodo>;
  readonly lerVisita: (id: string) => Promise<Resultado<Visita | null, FalhaAoLerVisita>>;
  readonly lerPedidos: (fazendaId: string) => Leitura<ReadonlyArray<PedidoDeAprovacao>>;
  readonly lerLancamentosAguardando?: (fazendaId: string) => Leitura<ReadonlyArray<PedidoDeAprovacao>>;
  readonly lerSugestoesDaFazenda?: (fazendaId: string) => Leitura<ReadonlyArray<SugestaoParaAFazenda>>;

  readonly lerEquipe: (fazendaId: string) => Leitura<ReadonlyArray<PessoaDaFazenda>>;
  readonly lerSociosDaFazenda?: (fazendaId: string) => Leitura<ReadonlyArray<string>>;
  readonly lerNomes: (fazendaId: string) => Leitura<ReadonlyArray<NomeNaFazenda>>;
  readonly lerRetiros: (fazendaId: string) => Leitura<ReadonlyArray<{ readonly id: string; readonly nome: string }>>;
  readonly lerContratos: () => Leitura<ReadonlyArray<ContratoLido>>;
  readonly lerHistoricoDoContrato?: (contratoId: string) => Leitura<HistoricoDoContrato>;
  readonly lerDiasDoAvisoDeRenovacao?: () => Leitura<number | null>;
  readonly lerComentarios?: (acaoId: string) => Leitura<ReadonlyArray<ComentarioDaAcao>>;
};

export type FiltroDaFazenda = { readonly fazendaId: string | null };
export type PeriodoDasVisitas = { readonly inicio: string; readonly fim: string };
