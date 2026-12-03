import type {
  DadosDaImportacaoDaTelaDeCadastro,
  DadosDasConfiguracoesDaTelaDeCadastro,
  DadosDoContratoDaTelaDeCadastro,
} from '@central/aplicacao';

export const CONTRATO_DE_EXEMPLO: DadosDoContratoDaTelaDeCadastro = {
  vigenciaInicio: '01/03/2026',
  vigenciaFim: '28/02/2027',
  renovaEmDias: 90,
  plano: 'Consultoria completa',
  visitasPorMes: 1,
  visitasFeitas: 9,
  visitasPrevistas: 12,
  escopo: ['Nutrição', 'pastagem', 'sanitário', 'Plano Tático', 'PBC mensal'],
  consultores: [
    { nome: 'Renata', papel: 'resp.' },
    { nome: 'Paulo', papel: 'sec.' },
  ],
};

export const CONFIGURACOES_DE_EXEMPLO: DadosDasConfiguracoesDaTelaDeCadastro = {
  fazenda: 'Fazenda Boa Vista',
  pesoDoSacoKg: 30,
  capacidadeDoVeiculoSacos: 0,
  racas: ['Nelore', 'Angus × Nelore', 'Senepol'],
};

export const IMPORTACAO_DE_EXEMPLO: DadosDaImportacaoDaTelaDeCadastro = {
  arquivo: 'fazenda-boa-vista.kml',
  tamanhoKb: 21,
  retiroPadraoId: 'novo',
  poligonosOcultos: 9,
  retiros: [
    { id: 'sede', nome: 'Sede' },
    { id: 'novo', nome: 'Retiro Novo' },
    { id: 'aroeira', nome: 'Retiro Aroeira' },
  ],
  poligonos: [
    {
      id: 'g1',
      nome: 'São José 12',
      retiroId: 'novo',
      areaHa: 52.4,
      capacidadeUa: 60,
      pontos: '10,40 160,5 180,120 20,150',
    },
    {
      id: 'g2',
      nome: 'São José 13',
      retiroId: 'novo',
      areaHa: 47.9,
      capacidadeUa: 55,
      pontos: '160,5 280,30 300,140 180,120',
    },
    {
      id: 'g3',
      nome: 'Brejinho',
      retiroId: 'novo',
      areaHa: 33,
      capacidadeUa: null,
      pontos: '20,150 180,120 190,200 40,220',
    },
    {
      id: 'g4',
      nome: 'Polígono 4',
      retiroId: null,
      areaHa: 8.1,
      capacidadeUa: null,
      pontos: '180,120 270,145 250,175 195,170',
    },
    {
      id: 'g5',
      nome: 'Pasto 31',
      retiroId: 'novo',
      areaHa: 61.2,
      capacidadeUa: 70,
      pontos: '190,200 270,180 290,250 210,260',
    },
  ],
};
