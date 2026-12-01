import { marcar, type Marca } from '../compartilhado/marca';
import { criarNumeroMarcado, ehNaoNegativo, type ErroDeNumero } from '../compartilhado/numeroMarcado';
import type { Resultado } from '../compartilhado/resultado';
import { KG_POR_UA } from '../compartilhado/unidadeAnimal';
import type { KgPvPorHa } from './kgPvPorHa';

export type UaPorHectare = Marca<number, 'UaPorHectare'>;

export type ErroDeUaPorHectare = ErroDeNumero<'ua_por_hectare_invalida'>;

export function criarUaPorHectare(informado: number): Resultado<UaPorHectare, ErroDeUaPorHectare> {
  return criarNumeroMarcado<'UaPorHectare', 'ua_por_hectare_invalida'>(
    informado,
    ehNaoNegativo,
    'ua_por_hectare_invalida',
  );
}

export function paraUaPorHectare(pesoVivo: KgPvPorHa): UaPorHectare {
  return marcar<number, 'UaPorHectare'>(pesoVivo / KG_POR_UA);
}
