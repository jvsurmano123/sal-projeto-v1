import type {
  AjudaDaFazenda,
  AjustesDaFazenda,
  AvisoDaFazenda,
  PreferenciasDaPessoa,
  ResultadoDeBusca,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';

export const AJUDA_DA_FAZENDA: AjudaDaFazenda = {
  consultora:
    'Não achou? Fale com o consultor da Máxima na próxima visita ou pelo contato que ele deixou. Não há canal de suporte no app.',
  categorias: [
    {
      id: 'primeiros',
      titulo: 'Primeiros passos',
      descricao: 'Entrar pelo celular, convidar a equipe, ligar o modo campo',
      contagem: '6 artigos',
    },
    {
      id: 'pbc',
      titulo: 'Entender o PBC',
      descricao: 'O que é cada número, "estimado" e "sem pesagem"',
      contagem: '9 artigos',
    },
    {
      id: 'sinal',
      titulo: 'Sem sinal no campo',
      descricao: 'Lançar offline, enviar depois, resolver conflitos',
      contagem: '5 artigos',
    },
    {
      id: 'videos',
      titulo: 'Tutoriais em vídeo',
      descricao: 'Distribuição no cocho, pesagem, transferência (2–4 min)',
      contagem: '12 vídeos · só online',
    },
  ],
  perguntas: [
    {
      pergunta: 'Por que o número aparece com "≈"?',
      resposta:
        'É uma estimativa: falta pesagem recente de alguns lotes. Quando a equipe lançar a pesagem, o número fica exato.',
    },
    {
      pergunta: 'Quem pode aprovar transferência, venda e abate?',
      resposta:
        'Transferência e ajuste de estoque: o dono ou o gerente. Compra, venda e abate: só o dono. Ninguém decide o próprio pedido.',
    },
    {
      pergunta: 'O capataz só vê os retiros dele?',
      resposta: 'Sim. Cada pessoa vê só os retiros que foram liberados para ela.',
    },
    {
      pergunta: 'Como baixo uma entrega em PDF?',
      resposta: 'Abra a entrega em Entregas e use o botão PDF.',
    },
    {
      pergunta: 'O que fazer quando aparece "Sessão expirada"?',
      resposta: 'Entre de novo com o seu celular. O que você lançou sem sinal continua guardado no aparelho.',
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

export const AJUSTES: AjustesDaFazenda = { versao: 1, pesoDoSacoKg: 30, capacidadeDoVeiculoKg: 6000 };

export const PREFERENCIAS: PreferenciasDaPessoa = { iniciais: 'JF', pendentes: 2 };
