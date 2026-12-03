import type { ConsultorReal } from '../funcionalidades/consultor/portas.ts';
import type { EstadoDaFlag } from './flags';

export type { ConsultorReal };

export function escolherConsultor(
  nucleo: EstadoDaFlag,
  criarReal: () => ConsultorReal,
): { readonly consultor?: ConsultorReal } {
  return nucleo === 'desligada' ? {} : { consultor: criarReal() };
}
