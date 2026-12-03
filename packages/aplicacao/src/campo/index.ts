export type { GeradorDeIdDeEvento, RegistradorDeEventos, RepositorioDeEventos } from './portas.ts';
export {
  criarRegistrarLancamento,
  type ComandoDeRegistrarLancamento,
  type DependenciasDosLancamentos,
  type ErroDeRegistrarLancamento,
} from './servidor/registrarLancamento.ts';
export {
  criarDecidirLancamento,
  type ComandoDeDecidirLancamento,
  type ErroDeDecidirLancamento,
} from './servidor/decidirLancamento.ts';
export type {
  DecisaoDoLancamento,
  DecisaoDoServidor,
  FalhaDaGravacaoDoLancamento,
  GravacaoDoLancamento,
  LancamentoGravado,
  LancamentoParaDecidir,
  RepositorioDosLancamentos,
} from './servidor/portas.ts';
export type {
  CofreDoCampo,
  ErroNoEnvio,
  ItemDaFila,
  MarcacaoDoItem,
  NovoItemDaFila,
  ResultadoDoEnvio,
  ServidorDoCampo,
} from './aparelho/portas.ts';
export {
  criarLancarNoCampo,
  type ComandoDeLancarNoCampo,
  type ErroDeLancarNoCampo,
  type LancadoNoAparelho,
} from './aparelho/lancarNoCampo.ts';
export { criarSincronizarCampo, type ComandoDeSincronizarCampo } from './aparelho/sincronizarCampo.ts';
export { criarLerCampo, type CampoNoAparelho } from './aparelho/lerCampo.ts';
