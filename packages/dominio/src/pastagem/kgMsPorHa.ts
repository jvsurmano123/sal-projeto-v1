import type { Marca } from '../compartilhado/marca';
import { criarNumeroMarcado, ehNaoNegativo, type ErroDeNumero } from '../compartilhado/numeroMarcado';
import type { Resultado } from '../compartilhado/resultado';

export type KgMsPorHa = Marca<number, 'KgMsPorHa'>;

export type ErroDeKgMsPorHa = ErroDeNumero<'kg_ms_por_ha_invalido'>;

export function criarKgMsPorHa(informado: number): Resultado<KgMsPorHa, ErroDeKgMsPorHa> {
  return criarNumeroMarcado<'KgMsPorHa', 'kg_ms_por_ha_invalido'>(informado, ehNaoNegativo, 'kg_ms_por_ha_invalido');
}
