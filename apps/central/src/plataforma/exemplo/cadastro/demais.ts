import type { DadosDasConfiguracoesDaTelaDeCadastro, DadosDoContratoDaTelaDeCadastro } from '@central/aplicacao';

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
  capacidadeDoVeiculoKg: null,
  racas: ['Nelore', 'Angus × Nelore', 'Senepol'],
};
