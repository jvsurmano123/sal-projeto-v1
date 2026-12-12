import type { EnvioDaGestao, FalhaDoPedidoDeGestao, PortaDoConviteDeAdmin } from '@central/aplicacao';
import type { ComandoDaDespesa, ComandoDaImplantacao, ComandoDoClienteNovo, Resultado } from '@central/dominio';
import type {
  AgenteConectado,
  AjudaDoConsultor,
  BuscaDoConsultor,
  CadastroDeClientes,
  ConhecimentoDoConsultor,
  ConversaDoAssistente,
  DespesasDoMes,
  ImplantacaoDaFazenda,
  NotificacoesDoConsultor,
  PedidoDaBusca,
  PerfilDoConsultor,
  PrevisaoDeNucleoDaCarteira,
  TrilhaDoConsultor,
} from './tipos.ts';

export type ErroDeExemplo = { readonly codigo: string };

type Leitura<T> = () => Promise<Resultado<T, ErroDeExemplo>>;

export type ExemplosDoConsultor = {
  readonly lerDespesas: Leitura<DespesasDoMes>;
  readonly lerConhecimento: Leitura<ConhecimentoDoConsultor>;
  readonly lerTrilha: Leitura<TrilhaDoConsultor>;
  readonly lerConversa: Leitura<ConversaDoAssistente>;
  readonly lerBusca: (pedido: PedidoDaBusca) => Promise<Resultado<BuscaDoConsultor, ErroDeExemplo>>;
  readonly lerNotificacoes: Leitura<NotificacoesDoConsultor>;
  readonly lerPrevisaoDeNucleo: Leitura<PrevisaoDeNucleoDaCarteira>;
  readonly lerCadastroDeClientes: Leitura<CadastroDeClientes>;
  readonly lerImplantacao: (fazendaId: string) => Promise<Resultado<ImplantacaoDaFazenda, ErroDeExemplo>>;
  readonly lerAjuda: Leitura<AjudaDoConsultor>;
  readonly lerPerfil: Leitura<PerfilDoConsultor>;
  readonly lerAgentes: Leitura<ReadonlyArray<AgenteConectado>>;
};

type Pedido<C> = { readonly chave: string; readonly id: string; readonly comando: C };

export type PastoNovo = {
  readonly fazendaId: string;
  readonly retiroId: string;
  readonly nome: string;
  readonly areaHa: number;
};

export type AnexoDaDespesa = { readonly despesaId: string; readonly jpegBase64: string };

export type AnexoGuardado = { readonly caminho: string; readonly repeticao: 'primeira_vez' | 'ja_guardada' };

export type EnvioDasDespesas = { readonly chave: string; readonly mes: string };

export type DocumentoDeReembolso = { readonly url: string; readonly competencia: string };

export type ResultadoDoConsultor<T> = Promise<Resultado<T, FalhaDoPedidoDeGestao>>;

export type ComandosDoConsultor = {
  readonly enviarDespesa: (pedido: Pedido<ComandoDaDespesa>) => EnvioDaGestao;
  readonly enviarClienteNovo: (pedido: Pedido<ComandoDoClienteNovo>) => EnvioDaGestao;
  readonly enviarImplantacao: (pedido: Pedido<ComandoDaImplantacao>) => EnvioDaGestao;
  readonly enviarPasto: (pedido: Pedido<PastoNovo>) => EnvioDaGestao;
  readonly marcarAvisosComoLidos: (ids: ReadonlyArray<string>) => EnvioDaGestao;
  readonly concluirArtigoDaTrilha: (artigo: ArtigoConcluido) => EnvioDaGestao;
  readonly abrirFazenda: (pedido: { readonly chave: string; readonly fazendaId: string }) => EnvioDaGestao;
  readonly conviteDeAdmin: PortaDoConviteDeAdmin;
  readonly gravarSaldoInicial: (pedido: {
    readonly chave: string;
    readonly fazendaId: string;
    readonly insumoId: string;
    readonly quilos: number;
  }) => EnvioDaGestao;
  readonly enviarAnexoDaDespesa: (anexo: AnexoDaDespesa) => ResultadoDoConsultor<AnexoGuardado>;
  readonly enviarMesDasDespesas: (pedido: EnvioDasDespesas) => EnvioDaGestao;
  readonly gerarRelatorioDeReembolso: (pedido: {
    readonly competencia: string;
  }) => ResultadoDoConsultor<DocumentoDeReembolso>;
};

export type ArtigoConcluido = { readonly versaoId: string; readonly artigoId: string };

export type ConsultorReal = {
  readonly leitores: Pick<
    ExemplosDoConsultor,
    | 'lerDespesas'
    | 'lerBusca'
    | 'lerNotificacoes'
    | 'lerCadastroDeClientes'
    | 'lerImplantacao'
    | 'lerPerfil'
    | 'lerTrilha'
    | 'lerPrevisaoDeNucleo'
  >;
  readonly comandos: ComandosDoConsultor;
};
