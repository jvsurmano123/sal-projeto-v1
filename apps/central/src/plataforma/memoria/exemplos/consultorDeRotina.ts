import type {
  ConhecimentoDoConsultor,
  ConversaDoAssistente,
  TrilhaDoConsultor,
  DespesasDoMes,
  BuscaDoConsultor,
} from '../../../funcionalidades/consultor/tipos.ts';

export const DESPESAS: DespesasDoMes = {
  origem: 'exemplo',
  mes: 'novembro 2026',
  hoje: '2026-11-30',
  envio: { prazo: '05/12', aprovador: 'Paulo Mendes', mesAnterior: 'aprovado em 06/11 e pago no reembolso' },
  valorPorKm: 1.1,
  visitas: [
    { id: 'Santa Luzia · Boa Vista', rotulo: 'Santa Luzia · Boa Vista' },
    { id: 'Rio Manso · Pecuária Rio Manso', rotulo: 'Rio Manso · Pecuária Rio Manso' },
  ],
  lancamentos: [
    {
      id: 'd1',
      dia: '27/11',
      visita: 'Santa Luzia · Boa Vista',
      tipo: 'Km (odômetro)',
      detalhe: '84.212 → 84.384 · 172 km',
      km: 172,
      fotos: 2,
      valor: 189.2,
    },
    {
      id: 'd2',
      dia: '27/11',
      visita: 'Santa Luzia · Boa Vista',
      tipo: 'Pedágio',
      detalhe: 'BR-158 · ida e volta',
      km: 0,
      fotos: 1,
      valor: 23.4,
    },
    {
      id: 'd3',
      dia: '24/11',
      visita: 'Rio Manso · Pecuária Rio Manso',
      tipo: 'Hospedagem',
      detalhe: 'Hotel em Água Boa · 1 diária',
      km: 0,
      fotos: 0,
      valor: 210,
    },
    {
      id: 'd4',
      dia: '24/11',
      visita: 'Rio Manso · Pecuária Rio Manso',
      tipo: 'Alimentação',
      detalhe: 'Almoço e jantar',
      km: 0,
      fotos: 0,
      valor: 86.5,
    },
    {
      id: 'd5',
      dia: '17/11',
      visita: 'Primavera · Agropec. Primavera',
      tipo: 'Km (odômetro)',
      detalhe: '83.610 → 83.846 · 236 km',
      km: 236,
      fotos: 2,
      valor: 259.6,
    },
  ],
};

export const TRILHA: TrilhaDoConsultor = {
  origem: 'exemplo',
  titulo: 'Formação do consultor Máxima',
  versaoId: null,
  modulos: [
    { id: 'm1', titulo: 'Padrão Máxima de lotação', detalhe: '25 min', situacao: 'concluido' },
    { id: 'm2', titulo: 'Como ler o PBC com o produtor', detalhe: '30 min', situacao: 'concluido' },
    { id: 'm3', titulo: 'Plano de Alimentação e Nutrição (PAN)', detalhe: '40 min', situacao: 'andamento' },
    { id: 'm4', titulo: 'Sanitário e mortalidade', detalhe: '35 min', situacao: 'novo' },
    { id: 'm5', titulo: 'Conversa difícil: cliente no vermelho', detalhe: '20 min', situacao: 'novo' },
  ],
};

export const CONHECIMENTO: ConhecimentoDoConsultor = {
  materiais: [
    { id: 'a1', titulo: 'Guia de avaliação de pasto', tipo: 'PDF', origem: 'Diretoria técnica' },
    { id: 'a2', titulo: 'Planilha de conferência de cocho', tipo: 'Planilha', origem: 'Diretoria técnica' },
    { id: 'a3', titulo: 'Como explicar o semáforo ao produtor', tipo: 'Vídeo', origem: 'Treinamento' },
  ],
  casos: [
    {
      id: 'c1',
      titulo: 'Consumo abaixo do PAN depois da troca de cocho',
      resumo: 'O retiro baixou o consumo por três semanas; a distribuição às terças resolveu.',
      data: '22/11',
    },
    {
      id: 'c2',
      titulo: 'Mortalidade em lote de garrote',
      resumo: 'Raio em pasto de aroeira; cerca e pouso revistos com o gerente.',
      data: '15/11',
    },
  ],
};

export const CONVERSA: ConversaDoAssistente = {
  contexto: 'Pecuária Rio Manso › Faz. Rio Manso',
  cotaUsada: 142,
  cotaTotal: 200,
  renovaEm: '01/12',
  pergunta: 'Por que a saúde do Rio Manso caiu de 58 para 41 em novembro?',
  resposta: [
    'A nota caiu 17 pontos por três motivos (sem contar satisfação):',
    '1. Alertas (−8): estoque de proteinado 0,3% furando e lotação acima do suporte no Pasto Aroeira 3.',
    '2. Rotina (−6): 3 ações vencidas e a visita de novembro não aconteceu.',
    '3. Resultados (−3): consumo 18% abaixo do PAN em outubro.',
  ],
  fontes: [
    { id: '1', rotulo: 'Alertas abertos · Rio Manso', detalhe: '2 alertas · atualizado há 5 min' },
    { id: '2', rotulo: 'Plano de ação · Rio Manso', detalhe: '11 ações · 3 vencidas' },
    { id: '3', rotulo: 'Fechamento de consumo · out. · v1', detalhe: 'Entregue em 08/11' },
  ],
  acaoSugerida: {
    titulo: 'Criar ação: "Comprar 120 sacos de proteinado 0,3% até 02/12"',
    detalhes: 'Responsável: gerente (Marcos) · área Nutrição · origem: Assistente',
  },
  perguntasProntas: [
    'Quais lotes estão fora da meta de consumo?',
    'Resuma o mês da Santa Luzia para o PBC',
    'Há lançamento suspeito nesta semana?',
  ],
};

export const BUSCA: BuscaDoConsultor = {
  origem: 'exemplo',
  total: 6,
  resultados: [
    {
      id: 'b1',
      tipo: 'cliente',
      titulo: 'Agropecuária Santa Luzia',
      contexto: 'Cliente · 2 fazendas',
      fazendaId: 'f1',
    },
    {
      id: 'b2',
      tipo: 'fazenda',
      titulo: 'Fazenda Boa Vista',
      contexto: 'Santa Luzia · Nova Xavantina, MT',
      fazendaId: 'f1',
    },
    {
      id: 'b3',
      tipo: 'lote',
      titulo: 'Lote Garrote 07',
      contexto: 'Fazenda Boa Vista · Pasto Aroeira 1',
      fazendaId: 'f1',
    },
    {
      id: 'b4',
      tipo: 'pasto',
      titulo: 'Pasto Aroeira 3',
      contexto: 'Fazenda Rio Manso · Retiro Sede',
      fazendaId: 'f2',
    },
    {
      id: 'b5',
      tipo: 'entrega',
      titulo: 'Fechamento de consumo · out/2026',
      contexto: 'Fazenda Boa Vista · entregue 08/11',
      fazendaId: 'f1',
    },
    {
      id: 'b6',
      tipo: 'documento',
      titulo: 'Contrato de consultoria',
      contexto: 'Pecuária Rio Manso · vence em 2027',
      fazendaId: 'f2',
    },
  ],
};
