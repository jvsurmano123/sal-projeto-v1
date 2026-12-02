import { marcar, type Marca } from './marca.ts';
import { criarNumeroMarcado, ehNaoNegativo, type ErroDeNumero } from './numeroMarcado.ts';
import type { Resultado } from './resultado.ts';

const CENTAVOS_POR_REAL = 100;

export type Reais = Marca<number, 'Reais'>;

export type ReaisPorKg = Marca<number, 'ReaisPorKg'>;

export type ErroDeReaisPorKg = ErroDeNumero<'reais_por_kg_invalido'>;

export function criarReaisPorKg(informado: number): Resultado<ReaisPorKg, ErroDeReaisPorKg> {
  return criarNumeroMarcado<'ReaisPorKg', 'reais_por_kg_invalido'>(informado, ehNaoNegativo, 'reais_por_kg_invalido');
}

export function paraCentavos(reais: number): number {
  return Math.round(reais * CENTAVOS_POR_REAL);
}

export function reaisDeCentavos(centavos: number): Reais {
  return marcar<number, 'Reais'>(centavos / CENTAVOS_POR_REAL);
}
