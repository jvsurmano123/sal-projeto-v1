import { criarHectares, type Hectares } from '../compartilhado/hectares.ts';

export type AreasDoPasto = {
  readonly areaOficial: Hectares | null;
  readonly areaCalculada: Hectares | null;
  readonly valeACalculada: boolean;
};

export type AreasDoPastoEmHa = {
  readonly areaOficialHa: number | null;
  readonly areaCalculadaHa: number | null;
  readonly valeACalculada: boolean;
};

function emHectares(valor: number | null): Hectares | null {
  if (valor === null) return null;
  const area = criarHectares(valor);
  return area.ok ? area.valor : null;
}

export function areaVigenteEmHa({ areaOficialHa, areaCalculadaHa, valeACalculada }: AreasDoPastoEmHa): Hectares | null {
  return areaVigenteDoPasto({
    areaOficial: emHectares(areaOficialHa),
    areaCalculada: emHectares(areaCalculadaHa),
    valeACalculada,
  });
}

export function areaVigenteDoPasto({ areaOficial, areaCalculada, valeACalculada }: AreasDoPasto): Hectares | null {
  if (valeACalculada && areaCalculada !== null) return areaCalculada;
  return areaOficial ?? areaCalculada;
}
