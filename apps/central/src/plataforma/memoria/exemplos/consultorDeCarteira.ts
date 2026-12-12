import type {
  AgenteConectado,
  AjudaDoConsultor,
  CadastroDeClientes,
  ImplantacaoDaFazenda,
  NotificacoesDoConsultor,
  PerfilDoConsultor,
  LinhaDaPrevisao,
  PrevisaoDeNucleoDaCarteira,
} from '../../../funcionalidades/consultor/tipos.ts';

export const NOTIFICACOES: NotificacoesDoConsultor = {
  origem: 'exemplo',
  avisos: [
    {
      id: 'n1',
      gravidade: 'danger',
      titulo: 'Estoque de proteinado 0,3% acaba em 4 dias',
      texto: 'Fazenda Rio Manso · compra recomendada até 02/12.',
      quando: 'há 2 h',
      lida: 'nao',
    },
    {
      id: 'n2',
      gravidade: 'conflict',
      titulo: '1 conflito enviado para revisão',
      texto: 'Fazenda Boa Vista · lote Garrote 07 lançado por duas pessoas.',
      quando: 'ontem',
      lida: 'nao',
    },
    {
      id: 'n3',
      gravidade: 'warning',
      titulo: 'Relatório da visita vence em 07/12',
      texto: 'Santa Luzia · visita de 30/11 em rascunho.',
      quando: 'ontem',
      lida: 'nao',
    },
    {
      id: 'n4',
      gravidade: 'info',
      titulo: 'Entrega lida pelo cliente',
      texto: 'PAN 2027 · v1 foi aberto pelo dono da Fazenda Boa Vista.',
      quando: '28/11',
      lida: 'nao',
    },
  ],
};

function linhaDeExemplo(
  linha: Pick<LinhaDaPrevisao, 'cliente' | 'nucleo' | 'situacao'> & { readonly sacos: ReadonlyArray<number> },
): LinhaDaPrevisao {
  return { ...linha, id: linha.cliente, quilos: linha.sacos.map((saco) => saco * 30) };
}

export const PREVISAO: PrevisaoDeNucleoDaCarteira = {
  origem: 'exemplo',
  meses: ['2026-12', '2027-01', '2027-02', '2027-03'],
  pesoDoSacoKg: 30,
  linhas: [
    linhaDeExemplo({
      cliente: 'Agropecuária Santa Luzia',
      nucleo: 'Núcleo Recria 40',
      sacos: [820, 790, 760, 700],
      situacao: 'real',
    }),
    linhaDeExemplo({
      cliente: 'Pecuária Rio Manso',
      nucleo: 'Núcleo Recria 40',
      sacos: [510, 540, 560, 520],
      situacao: 'estimada',
    }),
    linhaDeExemplo({
      cliente: 'Agropec. Primavera',
      nucleo: 'Núcleo Terminação',
      sacos: [300, 340, 380, 360],
      situacao: 'real',
    }),
    { id: 'boa-vista', cliente: 'Pecuária Boa Vista', nucleo: null, quilos: [], sacos: [], situacao: 'sem_plano' },
  ],
};

export const CADASTRO: CadastroDeClientes = {
  origem: 'exemplo',
  jaCadastrados: [
    { documento: '12345678000190', cliente: 'Pecuária Rio Manso', consultor: 'Renata Alves' },
    { documento: '98765432100', cliente: 'João Ferraz', consultor: 'Paulo Mendes' },
  ],
  frequencias: [
    { valor: 'quinzenal', rotulo: 'Quinzenal' },
    { valor: 'mensal', rotulo: 'Mensal' },
    { valor: 'bimestral', rotulo: 'Bimestral' },
  ],
};

export const IMPLANTACAO: ImplantacaoDaFazenda = {
  origem: 'exemplo',
  fazendaId: 'fazenda-em-implantacao',
  fazenda: 'Fazenda em implantação',
  retiros: [
    { id: 'Sede', nome: 'Sede' },
    { id: 'Barreiro', nome: 'Barreiro' },
  ],
  pastos: [
    { id: 'p1', nome: 'Sede 1', retiro: 'Sede', areaHa: 84.2, capacidadeUa: 110 },
    { id: 'p2', nome: 'Sede 2', retiro: 'Sede', areaHa: 62.5, capacidadeUa: 80 },
    { id: 'p3', nome: 'Barreiro 1', retiro: 'Barreiro', areaHa: 120.8, capacidadeUa: 150 },
  ],
  lotes: [
    {
      id: 'l1',
      nome: 'Garrote 01',
      pasto: 'p1',
      composicao: [{ id: 'c1', categoria: 'Garrote', cabecas: 180, era: '2025-03', eraEstimada: true, raca: 'Nelore' }],
    },
    {
      id: 'l2',
      nome: 'Vaca 01',
      pasto: 'p3',
      composicao: [{ id: 'c2', categoria: 'Vaca', cabecas: 210, era: '2021-09', eraEstimada: true, raca: '' }],
    },
  ],
  categorias: ['Bezerro', 'Garrote', 'Novilha', 'Vaca', 'Boi magro'].map((nome) => ({ id: nome, nome })),
  racas: ['Nelore', 'Angus', 'Cruzado'].map((nome) => ({ id: nome, nome })),
  cochos: [{ id: 'k1', nome: 'Cocho da sede', pasto: 'p1', principal: true }],
  insumos: [{ id: 'i1', nome: 'Núcleo recria', saldoInicial: null }],
  convidados: ['Marcos (gerente)', 'Dona Lúcia (capataz)'],
  donos: [],
  fuso: 'America/Cuiaba',
  abertura: null,
  faltas: ['dono'],
  minimo: [
    { id: 'retiro', rotulo: 'Fazenda e pelo menos 1 retiro', feito: 'sim' },
    { id: 'pasto', rotulo: 'Pastos', feito: 'sim' },
    { id: 'lote', rotulo: 'Lotes com cabeças e categoria', feito: 'sim' },
    { id: 'dono', rotulo: 'Dono convidado', feito: 'nao' },
    { id: 'cochos', rotulo: 'Cochos', feito: 'sim' },
    { id: 'estoque', rotulo: 'Estoque inicial · saldo inicial desconhecido', feito: 'pulado' },
  ],
};

export const AJUDA: AjudaDoConsultor = {
  origem: 'exemplo',
  contato: 'Fale com a coordenação da Máxima pelo WhatsApp da equipe.',
  temas: [
    {
      id: 'visita',
      titulo: 'Visita e relatório',
      soOnline: 'nao',
      perguntas: [
        {
          pergunta: 'Como faço check-in sem sinal?',
          resposta: 'O check-in fica guardado no aparelho e sobe quando houver sinal.',
        },
        {
          pergunta: 'Até quando entrego o relatório?',
          resposta: 'Até o prazo do calendário Máxima, mostrado no topo do relatório.',
        },
      ],
    },
    {
      id: 'despesas',
      titulo: 'Despesas e km',
      soOnline: 'nao',
      perguntas: [
        {
          pergunta: 'Preciso de foto do recibo?',
          resposta: 'Sim. Sem foto o lançamento aparece como "sem comprovante" e não deve ser enviado.',
        },
      ],
    },
    {
      id: 'videos',
      titulo: 'Vídeos de treinamento',
      soOnline: 'sim',
      perguntas: [{ pergunta: 'Onde ficam os vídeos?', resposta: 'Em Conhecimento. Os vídeos só abrem com internet.' }],
    },
  ],
};

export const PERFIL: PerfilDoConsultor = {
  origem: 'exemplo',
  nome: 'Renata Alves',
  iniciais: 'RA',
  funcao: 'Consultora · Centro-Oeste',
  pendentes: 4,
};

export const AGENTES: ReadonlyArray<AgenteConectado> = [
  {
    id: 'ag1',
    nome: 'Assistente de planilhas',
    desde: '12/11/2026',
    ultimoUso: 'ontem, 16:40',
    permissoes: ['Lê dados da carteira', 'Lança com a marca "via agente"', 'Não vê valores em R$', 'Não aprova'],
    acoes: 38,
  },
];
