import type { DadosDasFormulasDaTelaDeNutricao } from '@central/aplicacao';

export const FORMULAS_DE_EXEMPLO: DadosDasFormulasDaTelaDeNutricao = {
  consumoPadraoGramas: 150,
  suplementos: [
    {
      id: 'mineral-80',
      nome: 'Mineral Máxima 80',
      referenciaGramas: 90,
      versao: 2,
      valeDesde: '15/03',
      lotes: ['L-01 Vacas Sede', 'L-02 Vacas Mata', 'L-03 Vacas Barreiro', 'L-04 Matrizes', 'L-05 Secas'],
      usadoEmPanPublicado: 'sim',
      ingredientes: [
        { nome: 'Núcleo Máxima Seca 80', origem: 'catalogo', kgPorT: 800 },
        { nome: 'Sal comum', origem: 'estoque', kgPorT: 200 },
      ],
      versoes: [
        { versao: 2, quando: '15/03', motivo: 'troca de núcleo', vigente: 'sim' },
        { versao: 1, quando: '02/02', motivo: 'migrada', vigente: 'nao' },
      ],
    },
    {
      id: 'proteinado-01',
      nome: 'Proteinado 0,1%',
      referenciaGramas: 340,
      versao: 4,
      valeDesde: '12/10',
      lotes: ['L-07 Garrotes Mata', 'L-11 Novilhas recria', 'L-15 Garrotes Barreiro', 'L-16 Sede 03'],
      usadoEmPanPublicado: 'sim',
      ingredientes: [
        { nome: 'Núcleo Recria 40', origem: 'catalogo', kgPorT: 100 },
        { nome: 'Milho moído', origem: 'estoque', kgPorT: 640 },
        { nome: 'Farelo de soja', origem: 'estoque', kgPorT: 160 },
        { nome: 'Ureia pecuária', origem: 'estoque', kgPorT: 40 },
        { nome: 'Sal comum', origem: 'estoque', kgPorT: 60 },
      ],
      versoes: [
        { versao: 4, quando: '12/10', motivo: 'ajuste aceito do fechamento de setembro · Renata', vigente: 'sim' },
        { versao: 3, quando: '03/07', motivo: 'troca de farelo · Renata', vigente: 'nao' },
        { versao: 2, quando: '15/03', motivo: '', vigente: 'nao' },
        { versao: 1, quando: '02/02', motivo: 'migrada', vigente: 'nao' },
      ],
    },
    {
      id: 'proteinado-02',
      nome: 'Proteinado 0,2%',
      referenciaGramas: 700,
      versao: 1,
      valeDesde: '02/02',
      lotes: ['L-12 Bois magros'],
      usadoEmPanPublicado: 'nao',
      ingredientes: [
        { nome: 'Núcleo Recria 40', origem: 'catalogo', kgPorT: 200 },
        { nome: 'Milho moído', origem: 'estoque', kgPorT: 560 },
        { nome: 'Farelo de soja', origem: 'estoque', kgPorT: 180 },
        { nome: 'Ureia pecuária', origem: 'estoque', kgPorT: 60 },
      ],
      versoes: [{ versao: 1, quando: '02/02', motivo: 'migrada', vigente: 'sim' }],
    },
    {
      id: 'creep-03',
      nome: 'Creep Recria 0,3%',
      referenciaGramas: 300,
      versao: 3,
      valeDesde: '03/07',
      lotes: ['L-09 Bezerros ao pé Sede', 'L-10 Bezerros ao pé Mata'],
      usadoEmPanPublicado: 'sim',
      ingredientes: [
        { nome: 'Núcleo Recria 40', origem: 'catalogo', kgPorT: 150 },
        { nome: 'Milho moído', origem: 'estoque', kgPorT: 700 },
        { nome: 'Farelo de soja', origem: 'estoque', kgPorT: 150 },
      ],
      versoes: [
        { versao: 3, quando: '03/07', motivo: 'troca de farelo · Renata', vigente: 'sim' },
        { versao: 2, quando: '15/03', motivo: '', vigente: 'nao' },
        { versao: 1, quando: '02/02', motivo: 'migrada', vigente: 'nao' },
      ],
    },
  ],
};
