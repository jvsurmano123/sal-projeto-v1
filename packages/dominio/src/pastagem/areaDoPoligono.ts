import { criarHectares, type Hectares } from '../compartilhado/hectares.ts';
import { falha, type Resultado } from '../compartilhado/resultado.ts';

export const VERSAO_REGRA_DA_AREA_DO_POLIGONO = 1;

const RAIO_MEDIO_DA_TERRA_EM_METROS = 6_378_137;
const METROS_QUADRADOS_POR_HECTARE = 10_000;
const GRAUS_EM_MEIA_VOLTA = 180;
const MINIMO_DE_PONTOS_NO_ANEL = 4;
const DIVISOR_DA_AREA = 2;

export type CoordenadaDoPoligono = readonly [longitude: number, latitude: number];
export type AnelDoPoligono = ReadonlyArray<CoordenadaDoPoligono>;
export type PoligonoDeCoordenadas = ReadonlyArray<AnelDoPoligono>;

export type GeometriaDeArea =
  | { readonly type: 'Polygon'; readonly coordinates: PoligonoDeCoordenadas }
  | { readonly type: 'MultiPolygon'; readonly coordinates: ReadonlyArray<PoligonoDeCoordenadas> };

export type ErroDaAreaDoPoligono = { readonly codigo: 'anel_invalido' } | { readonly codigo: 'poligono_sem_area' };

function emRadianos(graus: number): number {
  return (graus * Math.PI) / GRAUS_EM_MEIA_VOLTA;
}

function termoDoAnel(anterior: CoordenadaDoPoligono, atual: CoordenadaDoPoligono): number {
  const deltaDaLongitude = emRadianos(atual[0] - anterior[0]);
  return deltaDaLongitude * (DIVISOR_DA_AREA + Math.sin(emRadianos(anterior[1])) + Math.sin(emRadianos(atual[1])));
}

function areaDoAnelEmMetrosQuadrados(anel: AnelDoPoligono): number {
  const soma = anel.reduce((total, ponto, indice) => {
    const proximo = anel[(indice + 1) % anel.length];
    return proximo === undefined ? total : total + termoDoAnel(ponto, proximo);
  }, 0);
  return (Math.abs(soma) * RAIO_MEDIO_DA_TERRA_EM_METROS * RAIO_MEDIO_DA_TERRA_EM_METROS) / DIVISOR_DA_AREA;
}

function areaDoPoligonoEmMetrosQuadrados(poligono: PoligonoDeCoordenadas): number {
  const [externo, ...buracos] = poligono;
  if (externo === undefined) return 0;
  return buracos.reduce(
    (total, buraco) => total - areaDoAnelEmMetrosQuadrados(buraco),
    areaDoAnelEmMetrosQuadrados(externo),
  );
}

function poligonosDaGeometria(geometria: GeometriaDeArea): ReadonlyArray<PoligonoDeCoordenadas> {
  return geometria.type === 'Polygon' ? [geometria.coordinates] : geometria.coordinates;
}

function todosOsAneisValidos(poligonos: ReadonlyArray<PoligonoDeCoordenadas>): boolean {
  return poligonos.every((poligono) => poligono.every((anel) => anel.length >= MINIMO_DE_PONTOS_NO_ANEL));
}

export function calcularAreaDoPoligono(geometria: GeometriaDeArea): Resultado<Hectares, ErroDaAreaDoPoligono> {
  const poligonos = poligonosDaGeometria(geometria);
  if (poligonos.length === 0 || !todosOsAneisValidos(poligonos)) return falha({ codigo: 'anel_invalido' });
  const metrosQuadrados = poligonos.reduce((total, poligono) => total + areaDoPoligonoEmMetrosQuadrados(poligono), 0);
  const hectares = criarHectares(metrosQuadrados / METROS_QUADRADOS_POR_HECTARE);
  return hectares.ok ? hectares : falha({ codigo: 'poligono_sem_area' });
}
