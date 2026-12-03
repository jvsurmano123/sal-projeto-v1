import type {
  DadosDasAcoesDaTelaDeRotina,
  DadosDasVisitasDaTelaDeRotina,
  DadosDosAlertasDaTelaDeRotina,
} from '@central/aplicacao';

export const VISITAS_DE_EXEMPLO: DadosDasVisitasDaTelaDeRotina = {
  visitas: [
    {
      id: 'V-05-12',
      data: '05/12 · sex',
      tipo: 'Visita técnica',
      quem: 'Renata Alves',
      relatorio: { situacao: 'agendada', texto: 'Agendada' },
      resultado: null,
    },
    {
      id: 'V-18-11',
      data: '18/11 · ter',
      tipo: 'Visita técnica',
      quem: 'Renata Alves',
      relatorio: { situacao: 'rascunho', texto: 'Rascunho · falta entregar' },
      resultado: '3 ações abertas · 1 alerta',
    },
    {
      id: 'V-21-10',
      data: '21/10 · ter',
      tipo: 'Reunião de resultados',
      quem: 'Renata + Paulo',
      relatorio: { situacao: 'entregue', texto: 'Entregue 23/10 · visto 2×' },
      resultado: 'Metas 2026 revistas',
    },
    {
      id: 'V-16-09',
      data: '16/09 · ter',
      tipo: 'Visita técnica',
      quem: 'Paulo Mendes',
      relatorio: { situacao: 'entregue', texto: 'Entregue 17/09 · visto 1×' },
      resultado: 'PAN v2 publicado',
    },
  ],
};

export const ACOES_DE_EXEMPLO: DadosDasAcoesDaTelaDeRotina = {
  concluidasNoAno: 12,
  acoes: [
    {
      id: 'A-01',
      situacao: 'atrasada',
      rotuloDaSituacao: 'Atrasada',
      titulo: 'Trocar boia do bebedouro do Pasto 12',
      responsavel: 'Gerente',
      prazo: 'venceu 25/11',
    },
    {
      id: 'A-02',
      situacao: 'vence',
      rotuloDaSituacao: 'Vence em 3 dias',
      titulo: 'Comprar ureia (150 kg)',
      responsavel: 'Gerente',
      prazo: '03/12',
    },
    {
      id: 'A-03',
      situacao: 'andamento',
      rotuloDaSituacao: 'Em andamento',
      titulo: 'Pesar lotes sem pesagem (3)',
      responsavel: 'Capataz',
      prazo: '15/12',
    },
    {
      id: 'A-04',
      situacao: 'aberta',
      rotuloDaSituacao: 'Aberta',
      titulo: 'Vedar Pasto Aroeira para a seca',
      responsavel: 'Dono',
      prazo: '20/01',
    },
  ],
};

export const ALERTAS_DE_EXEMPLO: DadosDosAlertasDaTelaDeRotina = {
  alertas: [
    {
      id: 'AL-01',
      gravidade: 'danger',
      rotulo: 'Crítico',
      texto: 'Consumo do Lote 07 a 38% do PAN há 6 dias',
      acoes: ['Abrir lote', 'Criar ação', 'Dispensar com motivo'],
    },
    {
      id: 'AL-02',
      gravidade: 'warning',
      rotulo: 'Atenção',
      texto: 'Ureia abaixo do mínimo (9 dias)',
      acoes: ['Abrir estoque', 'Criar ação'],
    },
    {
      id: 'AL-03',
      gravidade: 'offline',
      rotulo: 'Offline',
      texto: 'Capataz Zé Luiz sem enviar há 3 dias (12 no aparelho)',
      acoes: ['Ligar', 'Ver pendências'],
    },
  ],
};
