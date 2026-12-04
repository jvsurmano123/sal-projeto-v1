import type { MapaBase } from '@central/aplicacao';

const URL_DOS_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATRIBUICAO = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function mapaBaseOpenStreetMap(): MapaBase {
  return { urlDosTiles: URL_DOS_TILES, atribuicao: ATRIBUICAO, zoomMinimo: 2, zoomMaximo: 19 };
}
