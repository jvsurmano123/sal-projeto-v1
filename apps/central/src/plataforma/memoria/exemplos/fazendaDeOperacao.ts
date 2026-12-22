import type {
  InicioDaFazenda,
  NutricaoDaFazenda,
  PastagemDaFazenda,
  PlanoTaticoDaFazenda,
  RebanhoDaFazenda,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';

export const INICIO: InicioDaFazenda = {
  aprovacoesPendentes: 3,
  entregaNova: 'Fechamento de consumo · out/2026',
  acoesAbertas: 4,
  acoesVencidas: 2,
  chuvaDiaria: [18, 0, 4, 12, 20, 24, 6, 2, 0, 0, 8, 14, 22, 10, 4],
  chuvaPrevistaMm: 86,
  chuvaMediaMm: 210,
  indicadores: [
    {
      id: 'lotacao',
      rotulo: 'Lotação',
      valor: '1,24',
      unidade: 'UA/ha',
      situacao: 'estimado',
      detalhe: 'Estimado · 3 de 11 lotes sem pesagem',
      trecho: 'pastagem',
    },
    {
      id: 'eficiencia',
      rotulo: 'Eficiência de área',
      valor: '87',
      unidade: '% efetiva',
      situacao: 'ok',
      detalhe: 'Boa · 2.734 de 3.142 ha',
      trecho: 'pastagem',
    },
    {
      id: 'gmd',
      rotulo: 'GMD do período',
      valor: '0,58',
      unidade: 'kg/dia',
      situacao: 'ok',
      detalhe: 'Na meta · alvo 0,55',
      trecho: 'rebanho',
    },
    {
      id: 'mortalidade',
      rotulo: 'Mortalidade 12 m',
      valor: '1,9',
      unidade: '%',
      situacao: 'warning',
      detalhe: 'Atenção · meta ≤ 1,5%',
      trecho: 'rebanho',
    },
    {
      id: 'consumo',
      rotulo: 'Consumo × PAN',
      valor: '182',
      unidade: 'g/cab/dia',
      situacao: 'warning',
      detalhe: '−9% vs alvo 200',
      trecho: 'nutricao',
    },
    {
      id: 'pesagem',
      rotulo: 'Peso médio do lote Novilha 03',
      valor: '',
      unidade: '',
      situacao: 'sem_base',
      detalhe: 'sem pesagem',
      trecho: 'rebanho',
    },
  ],
  cotacoes: [
    { produto: 'Boi gordo', preco: 318, unidade: '@', variacao: 1.2 },
    { produto: 'Garrote 12 m', preco: 2840, unidade: 'cab', variacao: 0 },
    { produto: 'Milho', preco: 61.5, unidade: 'sc', variacao: -0.8 },
    { produto: 'Ureia', preco: 3120, unidade: 't', variacao: 0 },
  ],
  ultimaVisita: {
    entregaId: 'e3',
    quando: '22/11',
    consultor: 'Renata Alves',
    entregue: 'Entregue em 23/11 às 17:10 · versão 1',
    versao: 1,
    arquivo: 'fazenda-exemplo/relatorio-da-visita.pdf',
    relatorio: {
      resumo: 'Consumo × PAN: retiro Mata abaixo do alvo desde a troca de cocho em outubro.',
      combinamos: [
        {
          id: 'reforco-da-distribuicao',
          titulo: 'Reforçar a distribuição às terças no retiro Mata',
          responsavel: 'Gerente',
          prazo: '08/12',
          situacao: 'aberta',
        },
      ],
    },
  },
  entregas: [
    { id: 'e1', titulo: 'Fechamento de consumo · outubro', estado: 'Entregue 08/11' },
    { id: 'e2', titulo: 'PAN 2027 · v1', estado: 'Novo · não aberto' },
  ],
};

export const REBANHO: RebanhoDaFazenda = {
  unidadesAnimais: 3390,
  lotes: [
    { id: 'l1', nome: 'Vaca 01', pasto: 'Sede 1', categoria: 'Vaca', cabecas: 840, pesoMedioKg: 462 },
    { id: 'l2', nome: 'Vaca 02', pasto: 'Barreiro 2', categoria: 'Vaca', cabecas: 800, pesoMedioKg: 455 },
    { id: 'l3', nome: 'Bezerro 01', pasto: 'Sede 3', categoria: 'Bezerro ao pé', cabecas: 1090, pesoMedioKg: 118 },
    { id: 'l4', nome: 'Garrote 07', pasto: 'Aroeira 1', categoria: 'Garrote', cabecas: 824, pesoMedioKg: 284 },
    { id: 'l5', nome: 'Novilha 03', pasto: 'Mata 2', categoria: 'Novilha', cabecas: 466, pesoMedioKg: null },
  ],
};

export const PASTAGEM: PastagemDaFazenda = {
  eficienciaPercentual: 87,
  mapaBase: {
    urlDosTiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    atribuicao: '© OpenStreetMap contributors',
    zoomMinimo: 4,
    zoomMaximo: 19,
  },
  pastos: [
    { id: 'p1', nome: 'Sede 1', retiro: 'Sede', areaHa: 184, cabecas: 840, lotacao: 'ok', invasoras: 1, poligono: [] },
    {
      id: 'p2',
      nome: 'Barreiro 2',
      retiro: 'Barreiro',
      areaHa: 156,
      cabecas: 800,
      lotacao: 'warning',
      invasoras: 2,
      poligono: [],
    },
    {
      id: 'p3',
      nome: 'Aroeira 1',
      retiro: 'Mata',
      areaHa: 120,
      cabecas: 824,
      lotacao: 'danger',
      invasoras: 3,
      poligono: [],
    },
    {
      id: 'p4',
      nome: 'Mata 2',
      retiro: 'Mata',
      areaHa: 98,
      cabecas: 466,
      lotacao: 'ok',
      invasoras: null,
      poligono: [],
    },
    { id: 'p5', nome: 'Sede 5', retiro: 'Sede', areaHa: 75, cabecas: 0, lotacao: 'vedado', invasoras: 1, poligono: [] },
  ],
};

export const NUTRICAO: NutricaoDaFazenda = {
  demandaDaSemanaKg: 5360,
  diasDeConsumo: 7,
  lotes: [
    {
      id: 'n1',
      lote: 'Vaca 01',
      suplemento: 'Proteinado 0,3%',
      consumoGramas: 182,
      alvoGramas: 200,
      custoPorCabeca: 0.56,
      situacao: 'warning',
    },
    {
      id: 'n2',
      lote: 'Garrote 07',
      suplemento: 'Núcleo Recria 40',
      consumoGramas: 150,
      alvoGramas: 200,
      custoPorCabeca: 0.5,
      situacao: 'danger',
    },
    {
      id: 'n3',
      lote: 'Novilha 03',
      suplemento: 'Núcleo Recria 40',
      consumoGramas: 205,
      alvoGramas: 200,
      custoPorCabeca: 0.58,
      situacao: 'ok',
    },
  ],
};

export const PLANO_TATICO: PlanoTaticoDaFazenda = {
  vigencia: 'safra 2026/2027',
  sistemas: [
    { id: 's1', nome: 'Terminação a pasto', planejado: 430, realizado: 412, proximaEtapa: 'Abate em janeiro' },
    {
      id: 's2',
      nome: 'Recria com suplementação',
      planejado: 800,
      realizado: 640,
      proximaEtapa: 'Entrada de lote em dezembro',
    },
    { id: 's3', nome: 'Cria', planejado: 1000, realizado: 520, proximaEtapa: 'Estação de monta em outubro' },
  ],
};
