export type { Relogio } from './compartilhado/portas';
export { type ErroDaSegundaConfirmacao } from './autorizacao/casos-de-uso/codigoErrado';
export {
  criarConfirmarConfiguracaoDoSegundoFator,
  type CodigosDeReserva,
  type ComandoDeConfirmarConfiguracao,
  type DependenciasDeConfigurarSegundoFator,
} from './autorizacao/casos-de-uso/configurarSegundoFator';
export {
  criarConfirmarSegundoFator,
  type ComandoDeConfirmarSegundoFator,
  type DependenciasDeConfirmarSegundoFator,
} from './autorizacao/casos-de-uso/confirmarSegundoFator';
export {
  criarEntrarNaCentral,
  type ComandoDeEntrar,
  type DependenciasDeEntrarNaCentral,
} from './autorizacao/casos-de-uso/entrarNaCentral';
export {
  criarUsarCodigoDeReserva,
  type ComandoDeUsarCodigoDeReserva,
  type DependenciasDeUsarCodigoDeReserva,
} from './autorizacao/casos-de-uso/usarCodigoDeReserva';
export {
  criarVerificarAcessoACentral,
  type DependenciasDeVerificarAcessoACentral,
  type SituacaoDoAcesso,
} from './autorizacao/casos-de-uso/verificarAcessoACentral';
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
} from './autorizacao/portas';
