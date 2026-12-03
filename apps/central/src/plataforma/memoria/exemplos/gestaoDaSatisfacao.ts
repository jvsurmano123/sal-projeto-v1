import type {
  DistribuicaoDeExemplo,
  RelatorioGerencialDeExemplo,
  SatisfacaoDeExemplo,
} from '../../../funcionalidades/gestao-regional/portas.ts';

export const satisfacaoDeExemplo: SatisfacaoDeExemplo = {
  trimestre: '4º trimestre 2026',
  nps: 52,
  respondentes: 41,
  donos: 58,
  promotores: 62,
  neutros: 28,
  detratores: 10,
  notaDasVisitas: 4.6,
  notasDasVisitas: 112,
  notaDasEntregas: 4.3,
  notasDasEntregas: 37,
  notasBaixas: 3,
  respostas: [
    {
      id: 'r1',
      nota: 2,
      escala: '1 a 5',
      titulo: 'Agropecuária Boa Vista · entrega do PAN v2',
      comentario: 'O plano chegou depois que a seca já tinha começado. Precisava ter vindo em abril.',
      origem: 'Dono · 18/11 · consultor Diego Furtado',
    },
    {
      id: 'r2',
      nota: 10,
      escala: '0 a 10',
      titulo: 'Fazenda Ouro Fino · NPS do trimestre',
      comentario: 'A Paula resolveu o problema do cocho no retiro de cima em uma visita.',
      origem: 'Dono · 12/11 · consultora Paula Menezes',
    },
    {
      id: 'r3',
      nota: 5,
      escala: '1 a 5',
      titulo: 'Grupo Três Lagoas · visita de 26/11',
      comentario: 'Gostei do roteiro com fotos.',
      origem: 'Gerente · 27/11 · consultora Renata Alves',
    },
    {
      id: 'r4',
      nota: 4,
      escala: '1 a 5',
      titulo: 'Fazenda Rio Verde · visita de 20/11',
      comentario: '',
      origem: 'Gerente · 21/11 · consultora Paula Menezes',
    },
  ],
  consultores: [
    { nome: 'Paula Menezes', nps: 71, visita: 4.8, observacao: '' },
    { nome: 'Renata Alves', nps: 58, visita: 4.7, observacao: '' },
    { nome: 'Lúcia Prado', nps: 50, visita: 4.5, observacao: '' },
    { nome: 'Diego Furtado', nps: 8, visita: 3.9, observacao: '' },
    { nome: 'Bruno Sales', nps: null, visita: null, observacao: '2 respostas, poucas para mostrar' },
  ],
};

export const distribuicaoDeExemplo: DistribuicaoDeExemplo = {
  regiao: 'Centro-Oeste',
  consultores: [
    { nome: 'Diego Furtado', horas: 97, capacidade: 140 },
    { nome: 'Lúcia Prado', horas: 118, capacidade: 140 },
    { nome: 'Bruno Sales', horas: 64, capacidade: 100 },
    { nome: 'Renata Alves', horas: 148, capacidade: 140 },
    { nome: 'Paula Menezes', horas: 122, capacidade: 140 },
  ],
  clientes: [
    {
      id: 'santa-clara',
      nome: 'Fazenda Santa Clara',
      detalhe: '1 fazenda',
      horasPorMes: 12,
      responsavel: 'Diego Furtado',
      secundario: 'Diego Furtado',
    },
    {
      id: 'agua-limpa',
      nome: 'Fazenda Água Limpa',
      detalhe: '1 fazenda',
      horasPorMes: 9,
      responsavel: 'Diego Furtado',
      secundario: '',
    },
    {
      id: 'boa-vista',
      nome: 'Agropecuária Boa Vista',
      detalhe: '2 fazendas',
      horasPorMes: 40,
      responsavel: 'Diego Furtado',
      secundario: 'Renata Alves',
    },
    {
      id: 'bom-retiro',
      nome: 'Sítio Bom Retiro',
      detalhe: '1 fazenda',
      horasPorMes: 6,
      responsavel: 'Diego Furtado',
      secundario: '',
    },
  ],
  troca: {
    ausente: 'Tiago Ramos',
    inicio: '30/11/2026',
    fim: '11/12/2026',
    clientes: 9,
    horasPorMes: 52,
    sugestaoDeQuemCobre: 'Paula Menezes',
  },
};

export const relatorioGerencialDeExemplo: RelatorioGerencialDeExemplo = {
  periodo: 'novembro 2026',
  regiao: 'Centro-Oeste',
  manchete: 'Carteira estável, Diego precisa de apoio',
  resumo:
    '64 clientes e 41.280 cabeças. Saúde média 71. Cinco clientes no vermelho, dois com renovação nos próximos 60 dias. Visitas em 79% do contratado.',
  geradoEm: 'Central Máxima · gerado em 30/11/2026 por Marcos Coelho',
  secoes: [
    { id: 'saude', rotulo: 'Saúde da carteira', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
    { id: 'equipe', rotulo: 'Equipe (visitas, entregas, carga)', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
    { id: 'renovacoes', rotulo: 'Renovações e clientes em risco', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
    { id: 'satisfacao', rotulo: 'Satisfação (NPS)', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
    { id: 'nucleo', rotulo: 'Previsão de núcleo', exigeDiretoria: 'nao', marcadaDeInicio: 'nao' },
    { id: 'margem', rotulo: 'Margem por cliente · só diretoria', exigeDiretoria: 'sim', marcadaDeInicio: 'nao' },
  ],
  indicadores: [
    { rotulo: 'Saúde média', valor: '71' },
    { rotulo: 'Visitas', valor: '41/52' },
    { rotulo: 'Entregas em dia', valor: '92%' },
    { rotulo: 'NPS', valor: '+52' },
  ],
  carga: [
    { nome: 'Renata', horas: 148, capacidade: 140 },
    { nome: 'Paula', horas: 122, capacidade: 140 },
    { nome: 'Diego', horas: 97, capacidade: 140 },
  ],
};
