import type { DadosDaRetrospectivaDaTelaDeDocumentos, DadosDoDossieDaTelaDeDocumentos } from '@central/aplicacao';

export const DOSSIE_DE_EXEMPLO: DadosDoDossieDaTelaDeDocumentos = {
  periodos: ['12 meses · dez/2025 a nov/2026', 'Ano civil · 2026', 'Safra 2025/26'],
  paginas: 14,
  loteSemPesagem: 3,
  secoes: [
    { id: 'capa', rotulo: 'Capa e identificação (logo Máxima, CAR, área)', marcada: 'sim', origem: 'fazenda' },
    { id: 'rebanho', rotulo: 'Rebanho: cabeças, UA, evolução por categoria', marcada: 'sim', origem: 'fazenda' },
    { id: 'indicadores', rotulo: 'Indicadores: lotação, GMD, natalidade, desfrute', marcada: 'sim', origem: 'fazenda' },
    { id: 'plano', rotulo: 'Plano Tático e vendas previstas (12 meses)', marcada: 'sim', origem: 'fazenda' },
    { id: 'custos', rotulo: 'Custos de suplementação (R$/cab/mês)', marcada: 'nao', origem: 'fazenda' },
    { id: 'cofre', rotulo: 'Documentos do cofre: licença, CAR, cédula atual', marcada: 'sim', origem: 'fazenda' },
    { id: 'notas', rotulo: 'Notas privadas da Máxima (nunca saem no PDF)', marcada: 'nao', origem: 'privada' },
  ],
};

export const RETROSPECTIVA_DE_EXEMPLO: DadosDaRetrospectivaDaTelaDeDocumentos = {
  ano: 2026,
  fazenda: 'Boa Vista',
  cabecasNoInicio: 3880,
  cabecasNoFim: 4210,
  abates: 644,
  desvioDoPlanoPercentual: -5,
  lotacaoUaPorHa: 0.94,
  lotesSemPesagem: 3,
  fechamentoDoAno:
    'O consumo de suplemento fechou o ano dentro da tolerância do PAN, e a seca derrubou o GMD de maio a agosto.',
  proximosPassos: [
    'Separar a meta de GMD por época (águas × seca).',
    'Pesar todos os lotes a cada 90 dias.',
    'Ampliar o confinamento ou espalhar as entradas de dez/jan.',
  ],
};
