export type { Relogio } from './compartilhado/portas.ts';
export { type ErroDaSegundaConfirmacao } from './autorizacao/casos-de-uso/codigoErrado.ts';
export {
  criarConfirmarConfiguracaoDoSegundoFator,
  type CodigosDeReserva,
  type ComandoDeConfirmarConfiguracao,
  type DependenciasDeConfigurarSegundoFator,
} from './autorizacao/casos-de-uso/configurarSegundoFator.ts';
export {
  criarConfirmarSegundoFator,
  type ComandoDeConfirmarSegundoFator,
  type DependenciasDeConfirmarSegundoFator,
} from './autorizacao/casos-de-uso/confirmarSegundoFator.ts';
export {
  criarEntrarNaCentral,
  type ComandoDeEntrar,
  type DependenciasDeEntrarNaCentral,
} from './autorizacao/casos-de-uso/entrarNaCentral.ts';
export {
  criarUsarCodigoDeReserva,
  type ComandoDeUsarCodigoDeReserva,
  type DependenciasDeUsarCodigoDeReserva,
} from './autorizacao/casos-de-uso/usarCodigoDeReserva.ts';
export {
  criarVerificarAcessoACentral,
  type DependenciasDeVerificarAcessoACentral,
  type SituacaoDoAcesso,
} from './autorizacao/casos-de-uso/verificarAcessoACentral.ts';
export type {
  Autenticador,
  ConfiancaNoAparelho,
  ConfiguracaoDoAutenticador,
  ErroDeCodigo,
  ErroDeEntrarComEmail,
  EstadoDaSessao,
  EstadoDoSegundoFator,
  FalhaDeConexao,
  LeitorDePapeisNaEquipeMaxima,
  SegundoFator,
  Sessao,
} from './autorizacao/portas.ts';
