import type {
  AjudaDaFazenda,
  AjustesDaFazenda,
  AvisoDaFazenda,
  PreferenciasDaPessoa,
  ResultadoDeBusca,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';

export const AJUDA_DA_FAZENDA: AjudaDaFazenda = {
  consultora: 'Fale com a sua consultora. A Central não tem suporte por chat.',
  temas: [
    {
      id: 'pbc',
      titulo: 'Início e PBC',
      soOnline: 'nao',
      perguntas: [
        {
          pergunta: 'O que é o PBC?',
          resposta: 'É o painel com os quatro blocos da fazenda: área e pastagem, rebanho, nutrição e produção.',
        },
      ],
    },
    {
      id: 'aprovacoes',
      titulo: 'Aprovações e equipe',
      soOnline: 'nao',
      perguntas: [
        { pergunta: 'Quem aprova uma venda?', resposta: 'Só o dono. O gerente vê o pedido, mas não decide.' },
      ],
    },
    {
      id: 'campo',
      titulo: 'Campo e sem sinal',
      soOnline: 'nao',
      perguntas: [
        {
          pergunta: 'O que acontece sem sinal?',
          resposta: 'O lançamento fica guardado no aparelho e sobe quando houver sinal.',
        },
      ],
    },
    {
      id: 'videos',
      titulo: 'Vídeos',
      soOnline: 'sim',
      perguntas: [
        {
          pergunta: 'Onde ficam os tutoriais em vídeo?',
          resposta: 'Aqui, nesta ajuda. Os vídeos só abrem com internet.',
        },
      ],
    },
  ],
};

export const BUSCA_DA_FAZENDA: ReadonlyArray<ResultadoDeBusca> = [
  { id: 'b1', tipo: 'lote', titulo: 'Lote Garrote 07', contexto: 'Pasto Aroeira 1 · 824 cabeças' },
  { id: 'b2', tipo: 'pasto', titulo: 'Pasto Mata 2', contexto: 'Retiro Mata · 98 ha' },
  { id: 'b3', tipo: 'entrega', titulo: 'Fechamento de consumo · outubro', contexto: 'Entregue 08/11' },
  { id: 'b4', tipo: 'documento', titulo: 'Atestado de vacinação · aftosa', contexto: 'Vence em 15/12/2026' },
];

export const AVISOS_DA_FAZENDA: ReadonlyArray<AvisoDaFazenda> = [
  {
    id: 'a1',
    gravidade: 'danger',
    titulo: 'Estoque de núcleo acaba em 18 dias',
    texto: 'Compra recomendada até 05/12.',
    quando: 'hoje',
  },
  {
    id: 'a2',
    gravidade: 'conflict',
    titulo: '1 conflito de sincronização para decidir',
    texto: 'Lote Garrote 07.',
    quando: 'ontem',
  },
  {
    id: 'a3',
    gravidade: 'info',
    titulo: 'Entrega nova',
    texto: 'PAN 2027 · v1 entregue pela consultora.',
    quando: '28/11',
  },
];

export const AJUSTES: AjustesDaFazenda = { pesoDoSacoKg: 30, capacidadeDoVeiculoKg: 6000 };

export const PREFERENCIAS: PreferenciasDaPessoa = { iniciais: 'JF', pendentes: 2 };
