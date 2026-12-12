export {
  criarAcaoDoConsultorNaSugestao,
  type AcaoDoConsultor,
  type ComandoDaAcaoDoConsultor,
  type ErroDaAcaoDoConsultor,
} from './acaoDoConsultor.ts';
export {
  criarDecidirSugestaoPelaFazenda,
  type ComandoDeDecidirSugestaoPelaFazenda,
  type DependenciasDasSugestoes,
  type ErroDeDecidirSugestao,
} from './decidirSugestaoPelaFazenda.ts';
export { marcaDaSuspeita } from './marcaDaSuspeita.ts';
export { marcarSuspeitasDoLancamento } from './marcarSuspeitas.ts';
export type {
  DecisaoDaSugestaoNoBanco,
  DescarteNoBanco,
  EnvioDoConsultorNoBanco,
  FalhaDaGravacaoDaSugestao,
  MarcaDeSuspeita,
  MarcadorDeSuspeitas,
  RepositorioDasSugestoes,
  SituacaoDaSugestao,
  SugestaoGravada,
  SugestaoParaDecidir,
} from './portas.ts';
