export {
  criarDiaDaFazenda,
  criarFuso,
  contarDiasEntre,
  ehDepoisDe,
  FUSO_UTC,
  paraDiaDaFazenda,
  paraInstante,
  type DiaDaFazenda,
  type ErroDeDiaDaFazenda,
  type ErroDeFuso,
  type Fuso,
  type Instante,
} from './compartilhado/datas.ts';
export * from './acesso/index.ts';
export * from './autorizacao/index.ts';
export * from './campo/index.ts';
export { type BaixaDeEstoque, type DestinoDaBaixa } from './compartilhado/baixaDeEstoque.ts';
export { criarCabecas, type Cabecas, type ErroDeCabecas } from './compartilhado/cabecas.ts';
export { criarDias, DIAS_DO_ANO, type Dias, type ErroDeDias } from './compartilhado/dias.ts';
export { criarReaisPorKg, type ErroDeReaisPorKg, type Reais, type ReaisPorKg } from './compartilhado/dinheiro.ts';
export * from './servicos-externos/index.ts';
export { ErroInterno } from './compartilhado/erroInterno.ts';
export { criarFracao, type ErroDeFracao, type Fracao } from './compartilhado/fracao.ts';
export { criarHectares, type ErroDeHectares, type Hectares } from './compartilhado/hectares.ts';
export { type AjusteLocal, type ErroDeAjusteLocal } from './compartilhado/ajusteLocal.ts';
export { criarMesDoAno, type ErroDeMesDoAno, type MesDoAno } from './compartilhado/mesDoAno.ts';
export { paraIdDeEvento, type ErroDeIdDeEvento, type IdDeEvento } from './compartilhado/ids.ts';
export { falha, sucesso, type Falha, type Resultado, type Sucesso } from './compartilhado/resultado.ts';
export * from './distribuicao/index.ts';
export * from './derivados/index.ts';
export * from './documento-versionado/index.ts';
export * from './email/index.ts';
export * from './estoque/index.ts';
export * from './estrutura/index.ts';
export * from './gestao/index.ts';
export * from './livro-de-eventos/index.ts';
export * from './nutricao/index.ts';
export { areaEfetiva, type ErroDeAreaEfetiva } from './pastagem/areaEfetiva.ts';
export {
  analisarPastagens,
  type AnaliseDaPastagem,
  type FaixaDaEficiencia,
  type FaixasDaEficiencia,
  type PastoParaAnalise,
} from './pastagem/analiseDaPastagem.ts';
export {
  cargaSuporteMensal,
  type EntradaDaCargaSuporteMensal,
  type MesDaCargaSuporte,
} from './pastagem/cargaSuporteMensal.ts';
export {
  classificarPeloIndicador,
  INDICADORES_DO_MAPA,
  legendaDoIndicador,
  rotuloDoIndicador,
  type CorDoIndicador,
  type EntradaDoIndicador,
  type FaixaDoMapa,
  type IndicadorDoMapa,
} from './pastagem/indicadoresDoMapa.ts';
export {
  compararVedacaoPlanejada,
  type ComparacaoDaVedacaoPlanejada,
  type PeriodoDeVedacao,
  type SituacaoDaVedacaoPlanejada,
} from './pastagem/vedacaoPlanejada.ts';
export {
  areaVigenteDoPasto,
  areaVigenteEmHa,
  type AreasDoPasto,
  type AreasDoPastoEmHa,
} from './pastagem/areaVigenteDoPasto.ts';
export {
  calcularAreaDoPoligono,
  VERSAO_REGRA_DA_AREA_DO_POLIGONO,
  type AnelDoPoligono,
  type CoordenadaDoPoligono,
  type ErroDaAreaDoPoligono,
  type GeometriaDeArea,
  type PoligonoDeCoordenadas,
} from './pastagem/areaDoPoligono.ts';
export {
  balancoDeForragemDoAno,
  type BalancoDeForragemDoAno,
  type ForragemDoAno,
  type ResiduoFinalDaSeca,
} from './pastagem/balancoDeForragem.ts';
export {
  capacidadeDeSuporteDoPasto,
  producaoEfetiva,
  suporteNaEpoca,
  VERSAO_REGRA_DA_CAPACIDADE_DE_SUPORTE,
  type ErroDeCapacidadeDeSuporte,
  type ForragemDoPasto,
  type SuporteDoPasto,
  type SuporteNasEpocas,
} from './pastagem/capacidadeDeSuporte.ts';
export {
  cargaDoPasto,
  saldoEmCabecas,
  suporteEmCabecas,
  type CabecasCalculadas,
  type Carga,
  type GadoNoPasto,
  type SaldoNoPasto,
  type SuporteNoPasto,
} from './pastagem/cargaDoPasto.ts';
export {
  classificarLotacao,
  relacaoCargaSuporte,
  type ClassificacaoDeLotacao,
  type RelacaoCargaSuporte,
} from './pastagem/classificacaoDeLotacao.ts';
export { criarEpoca, type Epoca, type ErroDeEpoca } from './pastagem/epoca.ts';
export {
  criarFaixasDeLotacao,
  type ErroDeFaixasDeLotacao,
  type FaixasDeLotacao,
  type FaixasDeLotacaoInformadas,
} from './pastagem/faixasDeLotacao.ts';
export { criarKgMsPorHa, type ErroDeKgMsPorHa, type KgMsPorHa } from './pastagem/kgMsPorHa.ts';
export { criarKgPvPorHa, type ErroDeKgPvPorHa, type KgPvPorHa } from './pastagem/kgPvPorHa.ts';
export {
  cargaSuporteDaFazenda,
  lotacaoDoPasto,
  percentualDePastosDentroDoSuporte,
  VERSAO_REGRA_DA_LOTACAO,
  type AvisoDaLotacao,
  type ErroDaLotacaoDaFazenda,
  type ErroDePastosDentroDoSuporte,
  type LotacaoDaFazenda,
  type LotacaoDoPasto,
  type PastoNaLotacao,
  type PastosDentroDoSuporte,
  type ReferenciaDaLotacao,
} from './pastagem/lotacao.ts';
export {
  validarRecomendacaoDaLotacao,
  type ErroDaRecomendacaoDaLotacao,
  type RecomendacaoDaLotacao,
  type RecomendacaoDoPasto,
} from './pastagem/recomendacaoDaLotacao.ts';
export {
  criarUaPorHectare,
  paraUaPorHectare,
  type ErroDeUaPorHectare,
  type UaPorHectare,
} from './pastagem/uaPorHectare.ts';
export {
  parametrosDeManejoDaFazenda,
  type AjusteLocalDaFazenda,
  type ErroDoManejoDaFazenda,
} from './pastagem/manejoDaFazenda.ts';
export {
  criarParametrosDaForrageira,
  type AlturasDeManejo,
  type ErroDeParametrosDaForrageira,
  type ParametrosDaForrageira,
  type ParametrosDaForrageiraInformados,
} from './pastagem/parametrosDaForrageira.ts';
export {
  criarParametrosDeManejo,
  type ErroDeParametrosDeManejo,
  type ParametrosDeManejo,
  type ParametrosDeManejoInformados,
} from './pastagem/parametrosDeManejo.ts';
export {
  parametrosEfetivosDoPasto,
  type AjusteLocalDoPasto,
  type ErroDoPasto,
  type PadraoDoPasto,
  type ParametrosDoPasto,
} from './pastagem/parametrosDoPasto.ts';
export {
  capacidadeDeSuporteDaFazenda,
  type ErroDeSuporteDaFazenda,
  type SuporteDoPastoNaFazenda,
} from './pastagem/suporteDaFazenda.ts';
export * from './pastagem/cadastroDoPasto.ts';
export {
  criarVedacao,
  estaVedadoNoDia,
  vedacaoNoDia,
  vedacoesSeSobrepoem,
  type ErroDeVedacao,
  type Vedacao,
  type VedacaoInformada,
} from './pastagem/vedacao.ts';
export * from './padroes/index.ts';
export * from './planejamento/index.ts';
export * from './sanitario/index.ts';
export * from './tratos/index.ts';
export { arrobasDePesoVivo, type Arrobas, type ArrobasDoLote } from './rebanho/arrobas.ts';
export {
  CATEGORIAS_ANIMAIS,
  criarTabelaDeUaDeReferencia,
  type CategoriaAnimal,
  type CategoriaDoLote,
  type ErroDeTabelaDeUaDeReferencia,
  type TabelaDeUaDeReferencia,
  type UaDeReferenciaInformada,
} from './rebanho/categoriaAnimal.ts';
export {
  somarCabecas,
  type AvisoDoLote,
  type ComposicaoDoLote,
  type LinhaDaComposicao,
} from './rebanho/composicaoDoLote.ts';
export {
  animaisDiaDoLoteNaEpoca,
  cabecasMediasDaFazendaNaEpoca,
  type ErroDaEpoca,
  type EventoDaEpoca,
  type LoteDaEpoca,
} from './rebanho/efetivoDaEpoca.ts';
export {
  indicesDoHistorico,
  projetarRebanho,
  type EventoDoHistoricoDaProjecao,
  type IndicesDaProjecao,
  type MovimentoDaProjecao,
  type ProjecaoCalculada,
  type RebanhoPorCategoria,
} from './rebanho/projecaoDeRebanho.ts';
export { gadoDoLote, type GadoDoLote } from './rebanho/gadoDoLote.ts';
export {
  criarPesoMedio,
  origemDaConta,
  type ErroDePesoMedio,
  type OrigemDoPeso,
  type PesoMedio,
} from './rebanho/pesoMedio.ts';
export {
  pesoMedioPonderado,
  type ErroDePesoMedioPonderado,
  type ParcelaDoPesoMedio,
  type PesoMedioPonderado,
} from './rebanho/pesoMedioPonderado.ts';
export {
  avaliarTamanhoDoLote,
  classeDoLote,
  percentualDeLotesAdequados,
  type ClasseDoLote,
  type ErroDeLotesAdequados,
  type LotesAdequados,
  type TamanhoDoLote,
} from './rebanho/tamanhoDoLote.ts';
export {
  criarTamanhoMaximoDeLote,
  type ClasseDeTamanhoDeLote,
  type ErroDeTamanhoMaximoDeLote,
  type TamanhoMaximoDeLote,
} from './rebanho/tamanhoMaximoDeLote.ts';
export { uaDoLote, type UaDoLote, type UnidadesAnimais } from './rebanho/uaDoLote.ts';
