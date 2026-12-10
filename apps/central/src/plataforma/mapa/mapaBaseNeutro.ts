import type { MapaBase } from '@central/aplicacao';

const ATRIBUICAO = 'Desenho dos pastos · sem mapa de ruas (D-959)';

export function mapaBaseNeutro(): MapaBase {
  return { urlDosTiles: '', atribuicao: ATRIBUICAO, zoomMinimo: 2, zoomMaximo: 19 };
}
