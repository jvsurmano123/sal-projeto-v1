export type { GeradorDeIdDeEvento, RegistradorDeEventos, RepositorioDeEventos } from './portas.ts';
export type { SituacaoNaFila } from '@central/dominio';
export {
  criarRegistrarLancamento,
  criarRegistrarLancamentos,
  type ComandoDeRegistrarLancamento,
  type ComandoDeRegistrarLancamentos,
  type DependenciasDeRegistrarLancamento,
  type DependenciasDosLancamentos,
  type ErroDeRegistrarLancamento,
  type ResultadoDeUmLancamento,
} from './servidor/registrarLancamento.ts';
export {
  criarDecidirLancamento,
  type ComandoDeDecidirLancamento,
  type ErroDeDecidirLancamento,
} from './servidor/decidirLancamento.ts';
export type {
  AutorDoCampo,
  AutoresDoCampo,
  DecisaoDoLancamento,
  DecisaoDoServidor,
  FalhaDaDecisaoNoBanco,
  FalhaDaGravacaoDoLancamento,
  GravacaoDoLancamento,
  LancamentoGravado,
  LancamentoParaDecidir,
  MotivoDaRevisao,
  ParDoAparelho,
  ParDoAparelhoGravado,
  RegistroDoAparelho,
  RepositorioDosLancamentos,
} from './servidor/portas.ts';
export {
  caminhoDaFoto,
  criarGuardarFoto,
  MAXIMO_DE_BYTES_DA_FOTO,
  type ComandoDeGuardarFoto,
  type ErroDeGuardarFoto,
  type FotoDoCampo,
  type FotoGuardada,
  type FotoParaGravar,
  type RepositorioDasFotos,
} from './servidor/guardarFoto.ts';
export type {
  CofreDoCampo,
  ComandoDeDecisaoNoServidor,
  CorrecaoDoItem,
  ErroDaDecisaoNoServidor,
  ErroNoEnvio,
  FichaDaBatidaDoCampo,
  FichaDaBatidaGerada,
  GuiaDoCampo,
  ItemDaFila,
  LeitorDeGuias,
  MarcacaoDoItem,
  NovoItemDaFila,
  ResultadoDoEnvio,
  ServidorDoCampo,
  SituacaoDecidida,
  SituacaoNoServidor,
} from './aparelho/portas.ts';
export {
  criarLancarNoCampo,
  type ComandoDeLancarNoCampo,
  type CochoJaGuardado,
  type ErroDeLancarNoCampo,
  type LancadoNoAparelho,
} from './aparelho/lancarNoCampo.ts';
export {
  criarLancarEstoqueDoEscritorio,
  criarLerEstoqueDoEscritorio,
  type ComandoDeLancarEstoqueDoEscritorio,
  type DependenciasDoEstoqueDoEscritorio,
  type ErroDeLancarEstoqueDoEscritorio,
  type EstoqueDoEscritorio,
  type LancadoDoEscritorio,
  type SituacaoDoLancamentoDoEscritorio,
} from './escritorio/lancarEstoqueDoEscritorio.ts';
export { marcacaoDoResultado } from './aparelho/portas.ts';
export { criarSincronizarCampo, type ComandoDeSincronizarCampo } from './aparelho/sincronizarCampo.ts';
export { criarLerCampo, type CampoNoAparelho } from './aparelho/lerCampo.ts';
export {
  criarAbrirCampo,
  criarRegistrarAparelhoDoCampo,
  criarSairDoCampo,
  type AberturaDoCampo,
  type ErroDoPerfil,
  type Espera,
  type EstadoDoRegistro,
  type FazendaDoPerfil,
  type GuardaDoPerfil,
  type PerfilDoCampo,
  type ServidorDoPerfil,
} from './aparelho/sessaoDoCampo.ts';
export {
  ligarCampoNoAparelho,
  type AdaptadoresDoCampoNoAparelho,
  type AudioDaVoz,
  type CasosDeUsoDoCampo,
  type ConexaoDoAparelho,
  type RascunhoDaVoz,
  type RascunhoTranscrito,
  type TranscritorDaVoz,
} from './aparelho/ligarCampoNoAparelho.ts';
export { criarDescartarDoCampo, type ComandoDeDescartar, type ErroDeDescartar } from './aparelho/descartarDoCampo.ts';
export {
  criarTentarDeNovoNoCampo,
  type ComandoDeTentarDeNovo,
  type ErroDeTentarDeNovo,
} from './aparelho/tentarDeNovoNoCampo.ts';
export { criarCorrigirNoCampo, type ComandoDeCorrigir, type ErroDeCorrigir } from './aparelho/corrigirNoCampo.ts';
export {
  criarGuardarFotoNoCampo,
  criarLerFotosDoCampo,
  criarTrocarFotoNoCampo,
  fotoComErroDefinitivo,
  type CasoDaFoto,
  type CofreDeFotos,
  type ComandoDeGuardarFotoNoCampo,
  type ComandoDeTrocarFoto,
  type EnvioDeFoto,
  type ErroDaFoto,
  type FotoNoAparelho,
  type FotoPendente,
  type LocalizacaoDaFoto,
  type ServidorDeFotos,
  type SituacaoDaFoto,
} from './aparelho/fotosDoCampo.ts';
export {
  criarFicarSemAFoto,
  podeFicarSemAFoto,
  type ComandoDeFicarSemAFoto,
  type ErroDeFicarSemAFoto,
} from './aparelho/ficarSemAFoto.ts';
export { criarEnviarFotosDoCampo, type FotosEnviadas } from './aparelho/enviarFotosDoCampo.ts';
