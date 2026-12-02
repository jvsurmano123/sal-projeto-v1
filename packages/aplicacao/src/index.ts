export {
  criarEntrarNaCentral,
  type ComandoDeEntrar,
  type DependenciasDeEntrarNaCentral,
} from './autorizacao/casos-de-uso/entrarNaCentral.ts';
export {
  criarVerificarAcessoACentral,
  type DependenciasDeVerificarAcessoACentral,
  type SituacaoDoAcesso,
} from './autorizacao/casos-de-uso/verificarAcessoACentral.ts';
export type {
  Autenticador,
  ErroDeEntrarComEmail,
  EstadoDaSessao,
  FalhaDeConexao,
  LeitorDePapeisNaEquipeMaxima,
  Sessao,
} from './autorizacao/portas.ts';
