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
