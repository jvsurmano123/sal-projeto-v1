import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from './useLeitura.ts';

export function useForrageiras() {
  const { consultarForrageiras } = useCasosDeUso();
  return useLeitura(consultarForrageiras);
}
