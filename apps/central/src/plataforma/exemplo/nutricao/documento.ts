import type { DocumentoDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';

export const DOCUMENTO_DO_FECHAMENTO: DocumentoDoFechamentoDaTelaDeNutricao = {
  nome: 'Fechamento de consumo · novembro 2026',
  versaoNova: 2,
  vigenteDesde: '30/11/2026',
  consequencia:
    'O fechamento fica registrado com os dados até 30/11. Os meses passados continuam como foram publicados.',
  impacto: [
    { rotulo: 'Consumo real × alvo (g/cab/dia)', anterior: '−6%', nova: '−9%', diferenca: '−3 pp' },
    { rotulo: 'Fora da tolerância', anterior: '0 categorias', nova: '1 categoria', diferenca: '+1' },
    { rotulo: 'Distribuído no mês', anterior: '21,4 t', nova: '23,1 t', diferenca: '+8%' },
  ],
  oQueMudou:
    'Garrote · 3 lotes abaixo do alvo (−23%) · 2 lançamentos atrasados entraram e o mês foi recalculado · sugestão de ajuste da fórmula do Proteinado 0,1% pendente.',
  gestor: 'Marcos Teixeira',
  consultorMarcado: 'sim',
  consultora: 'Renata Alves',
  emitidoEm: '30/11/2026',
  linkDeEntrega: 'central.maxima.agr.br/e/7KQ2-FEC11',
  validadeDoLinkDias: 30,
  comentarioInicial: '',
  versoes: [
    {
      versao: 2,
      estado: 'rascunho',
      titulo: 'v2 · rascunho',
      selo: 'Rascunho',
      detalhe: 'Renata Alves · editando desde 28/11',
      visualizacoes: [],
      mudouAposEntrega: null,
    },
    {
      versao: 1,
      estado: 'entregue',
      titulo: 'v1 · publicada 02/11 · vigente',
      selo: 'Entregue 08/11',
      detalhe: 'Visto por João Ferraz (dono) em 08/11 às 18:40 · 3 visualizações',
      visualizacoes: ['Visto por João Ferraz (dono) em 08/11 às 18:40', 'Visto por Luana (gerente) em 09/11 às 07:12'],
      mudouAposEntrega: 'chegaram distribuições atrasadas de outubro. O PDF entregue fica como registro.',
    },
  ],
};
