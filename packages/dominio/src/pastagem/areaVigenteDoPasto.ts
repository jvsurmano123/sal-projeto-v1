import type { Hectares } from '../compartilhado/hectares.ts';

export type AreasDoPasto = {
  readonly areaOficial: Hectares | null;
  readonly areaCalculada: Hectares | null;
  readonly valeACalculada: boolean;
};

export function areaVigenteDoPasto({ areaOficial, areaCalculada, valeACalculada }: AreasDoPasto): Hectares | null {
  if (valeACalculada && areaCalculada !== null) return areaCalculada;
  return areaOficial ?? areaCalculada;
}
