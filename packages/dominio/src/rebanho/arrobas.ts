import type { Cabecas } from '../compartilhado/cabecas';
import { marcar, type Marca } from '../compartilhado/marca';
import type { OrigemDoPeso, PesoMedio } from './pesoMedio';

export const QUILOS_DE_PESO_VIVO_POR_ARROBA = 30;

export type Arrobas = Marca<number, 'Arrobas'>;

export type ArrobasDoLote = {
  readonly porCabeca: Arrobas;
  readonly total: Arrobas;
  readonly origem: OrigemDoPeso;
};

export function arrobasDePesoVivo(cabecas: Cabecas, pesoMedio: PesoMedio): ArrobasDoLote {
  return {
    porCabeca: emArrobas(pesoMedio.quilos),
    total: emArrobas(cabecas * pesoMedio.quilos),
    origem: pesoMedio.origem,
  };
}

function emArrobas(quilosDePesoVivo: number): Arrobas {
  return marcar<number, 'Arrobas'>(quilosDePesoVivo / QUILOS_DE_PESO_VIVO_POR_ARROBA);
}
