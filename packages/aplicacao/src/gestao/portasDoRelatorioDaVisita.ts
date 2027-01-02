import type {
  BaseDoRelatorio,
  ComandoDoRelatorio,
  EntregaDaVisita,
  PreparoDaVisita,
  RelatorioDaVisita,
  RelatorioLido,
  Resultado,
  RoteiroPublicado,
  VisitaSemRelatorio,
} from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';
import type {
  EnvioDaGestao,
  FalhaAoLerVisita,
  FalhaDoPedidoDeGestao,
  RepositorioDaGestao,
} from './portasDaGravacao.ts';

export type EnderecoDaFoto = { readonly caminho: string; readonly endereco: string };

export type PedidoDoPreparo = { readonly fazendaId: string; readonly visitaId?: string };

export type LeitorDoRelatorioDaVisita = {
  readonly lerRelatorioDaVisita: (visitaId: string) => Promise<Resultado<RelatorioLido | null, FalhaAoLerVisita>>;
  readonly lerPreparoDaVisita: (pedido: PedidoDoPreparo) => Leitura<PreparoDaVisita>;
  readonly lerRoteirosPublicados: () => Leitura<ReadonlyArray<RoteiroPublicado>>;
  readonly lerEntregasDasVisitas: (fazendaId: string) => Leitura<ReadonlyArray<EntregaDaVisita>>;
  readonly lerVisitasSemRelatorio: () => Leitura<ReadonlyArray<VisitaSemRelatorio>>;
  readonly abrirFotosDaVisita: (caminhos: ReadonlyArray<string>) => Leitura<ReadonlyArray<EnderecoDaFoto>>;
};

export type ChaveDoRelatorio = { readonly fazendaId: string; readonly visitaId: string };

export type FotoReduzida = ChaveDoRelatorio & {
  readonly fotoId: string;
  readonly largura: number;
  readonly altura: number;
  readonly jpeg: Uint8Array;
};

export type EnvioDoRelatorio<T> = Promise<Resultado<T, FalhaDoPedidoDeGestao>>;

export type CanalDoRelatorioDaVisita = {
  readonly enviarRelatorioDaVisita: (pedido: {
    readonly chave: string;
    readonly id: string;
    readonly comando: ComandoDoRelatorio;
  }) => EnvioDaGestao;
  readonly verPreviaDoRelatorio: (chave: ChaveDoRelatorio) => EnvioDoRelatorio<Uint8Array>;
  readonly entregarRelatorioDaVisita: (
    pedido: ChaveDoRelatorio & { readonly entregaId: string; readonly conferido?: string },
  ) => EnvioDoRelatorio<Pick<EntregaDaVisita, 'versao' | 'entregueEm'>>;
  readonly guardarFotoDoRelatorio: (foto: FotoReduzida) => EnvioDaGestao;
};

export type RepositorioDoRelatorioDaVisita = RepositorioDaGestao<RelatorioDaVisita> & {
  readonly lerBase: (visitaId: string) => Leitura<Omit<BaseDoRelatorio, 'atual'>>;
};
