import { marcar, type Marca } from '../compartilhado/marca';
import { criarNumeroMarcado, ehNaoNegativo, type ErroDeNumero } from '../compartilhado/numeroMarcado';
import type { Resultado } from '../compartilhado/resultado';

export const GRAMAS_POR_QUILO = 1000;

export type Quilos = Marca<number, 'Quilos'>;

export type ErroDeQuilos = ErroDeNumero<'quilos_invalidos'>;

export function criarQuilos(informado: number): Resultado<Quilos, ErroDeQuilos> {
  return criarNumeroMarcado<'Quilos', 'quilos_invalidos'>(informado, ehNaoNegativo, 'quilos_invalidos');
}

export function paraGramas(quilos: number): number {
  return Math.round(quilos * GRAMAS_POR_QUILO);
}

export function quilosDeGramas(gramas: number): Quilos {
  return marcar<number, 'Quilos'>(gramas / GRAMAS_POR_QUILO);
}
