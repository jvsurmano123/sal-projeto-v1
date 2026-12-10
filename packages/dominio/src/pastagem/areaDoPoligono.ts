import { criarHectares, type Hectares } from '../compartilhado/hectares.ts';
import { falha, type Resultado } from '../compartilhado/resultado.ts';

export type PontoDoPoligono = readonly [number, number];

export type ErroDeAreaDoPoligono =
  | { readonly codigo: 'poligono_com_menos_de_tres_pontos'; readonly pontos: number }
  | { readonly codigo: 'poligono_sem_area' };

const MINIMO_DE_PONTOS = 3;
const DOBRO = 2;
const METROS_POR_GRAU = 111_320;
const METROS_QUADRADOS_POR_HECTARE = 10_000;
const GRAUS_POR_METADE_DO_CIRCULO = 180;

export function areaDoPoligono(pontos: ReadonlyArray<PontoDoPoligono>): Resultado<Hectares, ErroDeAreaDoPoligono> {
  if (pontos.length < MINIMO_DE_PONTOS) {
    return falha({ codigo: 'poligono_com_menos_de_tres_pontos', pontos: pontos.length });
  }
  const latitudeMedia = pontos.reduce((soma, ponto) => soma + ponto[0], 0) / pontos.length;
  const metrosPorGrauDeLongitude = METROS_POR_GRAU * Math.cos((latitudeMedia * Math.PI) / GRAUS_POR_METADE_DO_CIRCULO);
  const areaEmMetros = Math.abs(areaComSinalDosPontos(pontos, metrosPorGrauDeLongitude));
  if (areaEmMetros === 0) {
    return falha({ codigo: 'poligono_sem_area' });
  }
  const hectares = criarHectares(areaEmMetros / METROS_QUADRADOS_POR_HECTARE);
  return hectares.ok ? hectares : falha({ codigo: 'poligono_sem_area' });
}

function areaComSinalDosPontos(pontos: ReadonlyArray<PontoDoPoligono>, metrosPorGrauDeLongitude: number): number {
  const projecao = pontos.map(
    ([latitude, longitude]) => [longitude * metrosPorGrauDeLongitude, latitude * METROS_POR_GRAU] as const,
  );
  const soma = projecao.reduce((acumulado, atual, indice) => {
    const proximo = projecao[(indice + 1) % projecao.length] ?? atual;
    return acumulado + atual[0] * proximo[1] - proximo[0] * atual[1];
  }, 0);
  return soma / DOBRO;
}
