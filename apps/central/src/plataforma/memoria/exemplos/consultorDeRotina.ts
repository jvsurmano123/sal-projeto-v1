import type {
  ConhecimentoDoConsultor,
  ConversaDoAssistente,
  TrilhaDoConsultor,
  BuscaDoConsultor,
} from '../../../funcionalidades/consultor/tipos.ts';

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
