import type { Hectares } from '../compartilhado/hectares.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import { falha, sucesso } from '../compartilhado/resultado.ts';

export type ErroDeAreaQueVale = { readonly codigo: 'sem_area_do_pasto' };

export type AreaQueVale = {
  readonly hectares: Hectares;
  readonly origem: 'oficial' | 'calculada';
};

export type AreasDoPasto = {
  readonly oficial: Hectares | null;
  readonly calculada: Hectares | null;
};

export function areaQueVale({ oficial, calculada }: AreasDoPasto): Resultado<AreaQueVale, ErroDeAreaQueVale> {
  if (oficial !== null) {
    return sucesso({ hectares: oficial, origem: 'oficial' });
  }
  if (calculada !== null) {
    return sucesso({ hectares: calculada, origem: 'calculada' });
  }
  return falha({ codigo: 'sem_area_do_pasto' });
}
