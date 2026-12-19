import type {
  AlvoDoConvite,
  Convite,
  PerfilDoConviteDaFazenda,
  PreferenciasDoUsuario,
  Resultado,
  SituacaoDoConvite,
  SituacaoDoEmail,
  SituacaoDoTermo,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';
import type { ConviteEnviado } from '../email/casos-de-uso/enviarConvitePorEmail.ts';
import type { DadosDoEmailDeConvite } from '../email/modeloDoConvite.ts';
import type { EstadoDosServicos } from '../servicos-externos/portas.ts';

export type DetalhesDoConvite = Convite & {
  readonly quemConvidou: string;
  readonly lugar: string;
  readonly nomesDosRetiros: ReadonlyArray<string>;
};

export type FalhaDaGravacaoDoConvite =
  | FalhaDeConexao
  | { readonly codigo: 'registro_desatualizado' }
  | { readonly codigo: 'registro_recusado' }
  | { readonly codigo: 'acao_fora_do_perfil' };

export type GravacaoDoConvite = Promise<Resultado<null, FalhaDaGravacaoDoConvite>>;

export type RepositorioDeConvites = {
  readonly lerPeloResumo: (resumo: string) => Leitura<DetalhesDoConvite | null>;
  readonly lerPeloId: (id: string) => Leitura<Convite | null>;
  readonly criar: (autorId: string, convite: Convite, resumo: string) => GravacaoDoConvite;
  readonly revogar: (autorId: string, id: string, versaoEsperada: number) => GravacaoDoConvite;
  readonly aceitar: (conviteId: string, usuarioId: string, nome: string) => GravacaoDoConvite;
  readonly lerSituacaoDoEmail: (email: string) => Leitura<SituacaoDoEmail>;
};

export type EnvioDoConvite = {
  readonly linkDoConvite: (token: string) => string | null;
  readonly enviar: (convite: DadosDoEmailDeConvite) => Promise<ConviteEnviado>;
};

export type TokenSorteado = { readonly token: string; readonly resumo: string };

export type CofreDeTokens = {
  readonly sortear: () => Promise<TokenSorteado>;
  readonly resumir: (token: string) => Promise<string>;
};

export type FalhaDaConta = FalhaDeConexao | { readonly codigo: 'conta_existente' };
export type FalhaDoLogin = FalhaDeConexao | { readonly codigo: 'senha_invalida' };

export type ContasDeAcesso = {
  readonly criarConta: (email: string, senha: string) => Promise<Resultado<string, FalhaDaConta>>;
  readonly entrar: (email: string, senha: string) => Promise<Resultado<string, FalhaDoLogin>>;
  readonly desfazerConta: (usuarioId: string) => Promise<void>;
};

export type ConviteCriado = {
  readonly id: string;
  readonly token: string;
  readonly expiraEm: string;
  readonly emailEnviado?: boolean | undefined;
};

export type ConviteAberto = {
  readonly quemConvidou: string;
  readonly lugar: string;
  readonly alvo: AlvoDoConvite;
  readonly nomesDosRetiros: ReadonlyArray<string>;
  readonly emailMascarado: string;
  readonly expiraEm: string;
};

export type ConviteDaLista = {
  readonly id: string;
  readonly versao: number;
  readonly nome: string;
  readonly email: string;
  readonly alvo: AlvoDoConvite;
  readonly expiraEm: string;
  readonly situacao: SituacaoDoConvite;
};

export type FalhaDoConvite = FalhaDeConexao | { readonly codigo: string };

export type CanalDosConvites = {
  readonly abrir: (token: string) => Promise<Resultado<ConviteAberto, FalhaDoConvite>>;
  readonly aceitar: (pedido: {
    readonly token: string;
    readonly nome: string;
    readonly senha: string;
  }) => Promise<Resultado<{ readonly email: string }, FalhaDoConvite>>;
  readonly criar: (pedido: {
    readonly id: string;
    readonly email: string;
    readonly nome: string;
    readonly alvo: AlvoDoConvite;
  }) => Promise<Resultado<ConviteCriado, FalhaDoConvite>>;
  readonly revogar: (pedido: {
    readonly id: string;
    readonly versao: number;
  }) => Promise<Resultado<null, FalhaDoConvite>>;
  readonly listarDaFazenda: (fazendaId: string) => Leitura<ReadonlyArray<ConviteDaLista>>;
  readonly listarDaMaxima: () => Leitura<ReadonlyArray<ConviteDaLista>>;
};

export type PedidoDaPessoaSemEmailNaFazenda = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly nomeDeUsuario?: string;
  readonly perfil: PerfilDoConviteDaFazenda;
  readonly retiros: ReadonlyArray<string>;
};

export type PessoaSemEmailComCodigo = { readonly nomeDeUsuario: string; readonly codigo: string };

export type PedidoDoPrimeiroAcessoPeloApp = {
  readonly usuario: string;
  readonly codigo: string;
  readonly novaSenha: string;
};

export type CanalDasPessoasSemEmail = {
  readonly criar: (
    pedido: PedidoDaPessoaSemEmailNaFazenda,
  ) => Promise<Resultado<PessoaSemEmailComCodigo, FalhaDoConvite>>;
  readonly primeiroAcesso: (pedido: PedidoDoPrimeiroAcessoPeloApp) => Promise<Resultado<null, FalhaDoConvite>>;
  readonly gerarNovaSenhaProvisoria: (pedido: {
    readonly fazendaId: string;
    readonly usuarioId: string;
  }) => Promise<Resultado<{ readonly codigo: string }, FalhaDoConvite>>;
};

export type TermoDaCentral = {
  readonly lerSituacao: () => Leitura<SituacaoDoTermo>;
  readonly aceitar: (versao: number) => Promise<Resultado<null, FalhaDeConexao>>;
};

export type ContaDaSessao = {
  readonly pedirLinkDeNovaSenha: (email: string, voltarPara: string) => Promise<Resultado<null, FalhaDeConexao>>;
  readonly trocarSenha: (
    senha: string,
  ) => Promise<
    Resultado<null, FalhaDeConexao | { readonly codigo: 'sem_sessao' } | { readonly codigo: 'senha_recusada' }>
  >;
  readonly sairDosOutrosAparelhos: () => Promise<Resultado<null, FalhaDeConexao>>;
};

export type FalhaDasPreferencias =
  FalhaDeConexao | { readonly codigo: 'sem_sessao' } | { readonly codigo: 'registro_desatualizado' };

export type PreferenciasDaConta = {
  readonly ler: () => Promise<Resultado<PreferenciasDoUsuario, FalhaDasPreferencias>>;
  readonly salvar: (preferencias: PreferenciasDoUsuario) => Promise<Resultado<number, FalhaDasPreferencias>>;
  readonly lerServicos: () => Promise<
    Resultado<{ readonly servicos: EstadoDosServicos; readonly temEmail: boolean }, FalhaDasPreferencias>
  >;
};

export type NivelDaSessaoDoApp = 'aal1' | 'aal2';

export type AppDeIa = { readonly id: string; readonly nome: string; readonly site: string | null };

export type PedidoDeConexao =
  | { readonly tipo: 'perguntar'; readonly app: AppDeIa; readonly retorno: string }
  | { readonly tipo: 'ja_aprovado'; readonly destino: string };

export type DecisaoDaConexao = 'aprovar' | 'recusar';

export type FalhaDaConexaoDeAgente =
  | FalhaDeConexao
  | { readonly codigo: 'sem_sessao' }
  | { readonly codigo: 'pedido_vencido' }
  | { readonly codigo: 'segundo_fator_pendente' };

export type PedidosDeConexao = {
  readonly nivelDaSessao: () => Promise<NivelDaSessaoDoApp>;
  readonly confirmarComSegundoFator: (autorizacaoId: string) => Promise<Resultado<null, FalhaDaConexaoDeAgente>>;
  readonly lerPedido: (autorizacaoId: string) => Promise<Resultado<PedidoDeConexao, FalhaDaConexaoDeAgente>>;
  readonly decidir: (
    autorizacaoId: string,
    decisao: DecisaoDaConexao,
  ) => Promise<Resultado<string, FalhaDaConexaoDeAgente>>;
};

export type AppConectado = { readonly app: AppDeIa; readonly conectadoEm: string };

export type AppsConectados = {
  readonly listar: () => Promise<Resultado<ReadonlyArray<AppConectado>, FalhaDaConexaoDeAgente>>;
  readonly desligar: (appId: string) => Promise<Resultado<null, FalhaDaConexaoDeAgente>>;
};

export type AdaptadoresDoAcesso = {
  readonly convites: CanalDosConvites;
  readonly pessoasSemEmail: CanalDasPessoasSemEmail;
  readonly termo: TermoDaCentral;
  readonly conta: ContaDaSessao;
  readonly preferencias: PreferenciasDaConta;
  readonly pedidosDeConexao: PedidosDeConexao;
  readonly appsConectados: AppsConectados;
};
