import type { Marca } from '../compartilhado/marca.ts';
import { criarNumeroMarcado, ehNaoNegativo, type ErroDeNumero } from '../compartilhado/numeroMarcado.ts';
import type { Resultado } from '../compartilhado/resultado.ts';

export type KgPvPorHa = Marca<number, 'KgPvPorHa'>;

export type ErroDeKgPvPorHa = ErroDeNumero<'kg_pv_por_ha_invalido'>;

export function criarKgPvPorHa(informado: number): Resultado<KgPvPorHa, ErroDeKgPvPorHa> {
  return criarNumeroMarcado<'KgPvPorHa', 'kg_pv_por_ha_invalido'>(informado, ehNaoNegativo, 'kg_pv_por_ha_invalido');
}
