import type { Instante, PapelNaEquipeMaxima, Resultado, UsuarioParaAutorizar } from '@central/dominio';

export type Sessao = { readonly usuarioId: string };

export type EstadoDaSessao =
  | { readonly tipo: 'ativa'; readonly sessao: Sessao }
  | { readonly tipo: 'sem_sessao' }
  | { readonly tipo: 'expirada' }
  | { readonly tipo: 'sem_conexao' };

export type FalhaDeConexao = { readonly codigo: 'sem_conexao' } | { readonly codigo: 'falha_no_servidor' };

export type ErroDeEntrarComEmail = { readonly codigo: 'credenciais_invalidas' } | FalhaDeConexao;

export type Autenticador = {
  readonly entrarComEmail: (email: string, senha: string) => Promise<Resultado<Sessao, ErroDeEntrarComEmail>>;
  readonly lerSessao: () => Promise<EstadoDaSessao>;
  readonly sair: () => Promise<void>;
  readonly observarFimDaSessao: (aoTerminar: () => void) => () => void;
};

export type LeitorDePapeisNaEquipeMaxima = {
  readonly lerPapeisAtivos: (
    usuarioId: string,
  ) => Promise<Resultado<ReadonlyArray<PapelNaEquipeMaxima>, FalhaDeConexao>>;
};

export type LeitorDoUsuarioParaAutorizar = {
  readonly lerUsuario: (usuarioId: string) => Promise<Resultado<UsuarioParaAutorizar, FalhaDeConexao>>;
};

export type EstadoDoSegundoFator = {
  readonly fatorConfirmadoId: string | undefined;
  readonly confirmadoEm: Instante | undefined;
};

export type ConfiguracaoDoAutenticador = {
  readonly fatorId: string;
  readonly qrCode: string;
  readonly segredo: string;
};

export type ErroDeCodigo = { readonly codigo: 'codigo_errado' } | FalhaDeConexao;

export type SegundoFator = {
  readonly lerEstado: () => Promise<Resultado<EstadoDoSegundoFator, FalhaDeConexao>>;
  readonly iniciarConfiguracao: () => Promise<Resultado<ConfiguracaoDoAutenticador, FalhaDeConexao>>;
  readonly confirmarCodigo: (fatorId: string, codigo: string) => Promise<Resultado<null, ErroDeCodigo>>;
  readonly gerarCodigosDeReserva: () => Promise<Resultado<ReadonlyArray<string>, FalhaDeConexao>>;
  readonly usarCodigoDeReserva: (codigo: string) => Promise<Resultado<null, ErroDeCodigo>>;
};

export type ConfiancaNoAparelho = {
  readonly lerConfiarAte: (usuarioId: string) => Instante | undefined;
  readonly confiarAte: (usuarioId: string, ate: Instante) => void;
};

export type LeitorDeVinculosNaFazenda = {
  readonly lerUsuarioNaFazenda: (
    usuarioId: string,
    fazendaId: string,
  ) => Promise<Resultado<UsuarioParaAutorizar, FalhaDeConexao>>;
};
