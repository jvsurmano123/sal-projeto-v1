import type {
  ConhecimentoDoConsultor,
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
