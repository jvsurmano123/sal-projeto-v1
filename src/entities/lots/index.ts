// Lots entity — barrel exports
export type { Lot, Reservoir, DistributionLog, DeliverySchedule, DeliveryStop, DeliveryChecklist } from '../../types';
export {
  isLoteArquivado,
  lotesAtivos,
  lotesArquivados,
  animaisAoArquivar,
  comSaidaDoArquivamento,
} from './arquivamento';
export type { MovimentoDeRebanho } from './arquivamento';
export {
  movimentosReversosDoLote,
  efetivoPorDia,
  diasAnimalDoLote,
  diasAnimalNoPeriodo,
} from './efetivoDoRebanho';
export type {
  LoteParaEfetivo,
  MorteParaEfetivo,
  NascimentoParaEfetivo,
  FontesDeMovimento,
  MovimentoReverso,
} from './efetivoDoRebanho';
export {
  loteAtivoDoPasto,
  mapaLoteAtivoPorPasto,
  mensagemErroLote,
  ehErroPastoOcupado,
  MENSAGEM_PASTO_OCUPADO,
  INDICE_UM_LOTE_ATIVO_POR_PASTO,
} from './loteDoPasto';
export {
  CATEGORIAS_ANIMAIS,
  SEXOS_ANIMAIS,
  OPCAO_NENHUM,
  idOuNulo,
  textoOuNulo,
  lerPeso,
  normalizarNomeLote,
  loteAtivoComMesmoNome,
  validarNovoLote,
} from './campos';
export type { CamposObrigatoriosLote } from './campos';
