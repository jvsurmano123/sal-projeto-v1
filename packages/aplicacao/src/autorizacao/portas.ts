import type { PapelNaEquipeMaxima, Resultado } from '@central/dominio';

export type Sessao = { readonly usuarioId: string };

export type EstadoDaSessao =
  { readonly tipo: 'ativa'; readonly sessao: Sessao } | { readonly tipo: 'sem_sessao' } | { readonly tipo: 'expirada' };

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
