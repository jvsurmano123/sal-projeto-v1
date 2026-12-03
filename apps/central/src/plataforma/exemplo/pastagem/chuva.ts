import type { DadosDeAreasEChuvaDaTelaDePastagem } from '@central/aplicacao';

const P = 'pastejo';
const L = 'lavoura';
const O = 'livre';

export const AREAS_E_CHUVA_DE_EXEMPLO: DadosDeAreasEChuvaDaTelaDePastagem = {
  ano: 2026,
  mesEmAndamento: 11,
  dataDeCorte: '30/11',
  anosDaMedia: 9,
  areas: [
    {
      id: 'talhao-norte',
      nome: 'Talhão Norte',
      origem: 'sobre o pasto Aroeira',
      areaHa: 180,
      tipo: 'Palhada de soja',
      meses: [L, L, L, L, L, O, P, P, P, O, L, L],
      kgMsPorHa: 5000,
    },
    {
      id: 'pivo-sul',
      nome: 'Pivô Sul',
      origem: 'área agrícola própria',
      areaHa: 120,
      tipo: 'Milho safrinha + braquiária',
      meses: [L, L, L, L, L, O, P, P, P, O, O, O],
      kgMsPorHa: 4200,
    },
  ],
  pluviometros: [
    {
      id: 'sede',
      nome: 'Sede',
      semLeituraHaDias: null,
      anoAtual: [260, 210, 190, 90, 30, 5, 0, 10, 40, 95, 160, null],
      mediaHistorica: [280, 220, 200, 100, 40, 10, 5, 10, 35, 110, 250, 270],
      anoAnterior: [240, 230, 180, 110, 50, 0, 0, 5, 60, 100, 240, 260],
    },
    {
      id: 'barreiro',
      nome: 'Barreiro',
      semLeituraHaDias: null,
      anoAtual: [240, 200, 170, 80, 25, 0, 0, 8, 35, 90, 152, null],
      mediaHistorica: [270, 215, 195, 95, 38, 8, 4, 9, 33, 105, 240, 265],
      anoAnterior: [225, 220, 175, 100, 45, 0, 0, 4, 55, 95, 230, 250],
    },
    {
      id: 'mata',
      nome: 'Mata',
      semLeituraHaDias: 12,
      anoAtual: [280, 230, 210, 100, 35, 8, 0, 12, 45, 100, null, null],
      mediaHistorica: [290, 230, 210, 105, 42, 12, 6, 11, 38, 115, 255, 275],
      anoAnterior: [250, 240, 190, 115, 55, 2, 0, 6, 62, 105, 245, 265],
    },
  ],
};
