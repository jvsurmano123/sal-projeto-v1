import type { DadosDaDietaDaTelaDeNutricao } from '@central/aplicacao';

export const DIETA_DE_EXEMPLO: DadosDaDietaDaTelaDeNutricao = {
  sistemas: [
    {
      id: 'confinamento-sede',
      nome: 'Confinamento Sede',
      descricao: '600 cab/giro',
      ingredientes: ['Silagem milho', 'Milho grão', 'Caroço algodão', 'Núcleo Conf. 80'],
      entradas: 600,
      origemDasEntradas: '600 entradas do Plano Tático v4 em 02/02/2027',
      periodo: 'fev–mai/2027',
      comprarAte: { 'Núcleo Conf. 80': '05/01' },
      fases: [
        {
          nome: 'Adaptação',
          dias: 14,
          kgPorCabecaDia: 18,
          composicaoPct: { 'Silagem milho': 70, 'Milho grão': 18, 'Caroço algodão': 8, 'Núcleo Conf. 80': 4 },
        },
        {
          nome: 'Crescimento',
          dias: 30,
          kgPorCabecaDia: 20.5,
          composicaoPct: { 'Silagem milho': 55, 'Milho grão': 30, 'Caroço algodão': 10, 'Núcleo Conf. 80': 5 },
        },
        {
          nome: 'Terminação',
          dias: 56,
          kgPorCabecaDia: 22,
          composicaoPct: { 'Silagem milho': 40, 'Milho grão': 43, 'Caroço algodão': 12, 'Núcleo Conf. 80': 5 },
        },
      ],
    },
    {
      id: 'tip-barreiro',
      nome: 'TIP Barreiro',
      descricao: 'semiconfinamento',
      ingredientes: ['Silagem milho', 'Milho grão', 'Núcleo Conf. 80'],
      entradas: 300,
      origemDasEntradas: '300 entradas do Plano Tático v4 em 15/06/2027',
      periodo: 'jun–set/2027',
      comprarAte: {},
      fases: [
        {
          nome: 'Adaptação',
          dias: 10,
          kgPorCabecaDia: 12,
          composicaoPct: { 'Silagem milho': 60, 'Milho grão': 36, 'Núcleo Conf. 80': 4 },
        },
        {
          nome: 'Terminação',
          dias: 60,
          kgPorCabecaDia: 15,
          composicaoPct: { 'Silagem milho': 45, 'Milho grão': 50, 'Núcleo Conf. 80': 5 },
        },
      ],
    },
  ],
};
