import type {
  ConteudoDaSaude,
  ConteudoDosAlertas,
  ConteudoDosFatores,
  ConteudoDosModelosSanitarios,
} from '@central/dominio';

export const FATORES: ConteudoDosFatores = {
  tipo: 'fatores',
  fatores: [
    {
      escore: 1,
      rotulo: 'muito magro',
      fator: 1.15,
    },
    {
      escore: 2,
      rotulo: 'magro',
      fator: 1.1,
    },
    {
      escore: 3,
      rotulo: 'bom',
      fator: 1,
    },
    {
      escore: 4,
      rotulo: 'gordo',
      fator: 0.95,
    },
    {
      escore: 5,
      rotulo: 'muito gordo',
      fator: 0.9,
    },
  ],
  tolerancias: [
    {
      id: 'mineral-80',
      suplemento: 'Mineral 80 (seca)',
      minimo: 60,
      maximo: 120,
      observacao: '—',
    },
    {
      id: 'proteinado',
      suplemento: 'Proteinado 0,1 % PV',
      minimo: 250,
      maximo: 500,
      observacao: 'Usado na validação da T-511',
    },
    {
      id: 'proteico-energetico',
      suplemento: 'Proteico-energético 0,3 %',
      minimo: 900,
      maximo: 1200,
      observacao: '—',
    },
  ],
};

export const MODELOS_SANITARIOS: ConteudoDosModelosSanitarios = {
  tipo: 'modelos_sanitarios',
  itens: [
    {
      id: 'brucelose',
      procedimento: 'Brucelose (B19)',
      publico: 'Bezerra · 3 a 8 meses',
      meses: 'mai e nov',
      obrigatoriedade: 'GO, MT · com atestado',
    },
    {
      id: 'raiva',
      procedimento: 'Raiva',
      publico: 'Todo o rebanho · reforço anual',
      meses: 'abr',
      obrigatoriedade: 'Não (recomendada)',
    },
    {
      id: 'clostridioses',
      procedimento: 'Clostridioses',
      publico: 'Bezerro(a) · desmama + 30 d',
      meses: 'conforme a desmama',
      obrigatoriedade: 'Não',
    },
    {
      id: 'vermifugacao',
      procedimento: 'Vermifugação estratégica',
      publico: 'Garrote e novilha',
      meses: 'mai · jul · set',
      obrigatoriedade: 'Não',
    },
  ],
};

export const ALERTAS: ConteudoDosAlertas = {
  tipo: 'alertas',
  itens: [
    {
      id: 'consumo-abaixo',
      alerta: 'Consumo abaixo do PAN',
      limite: '−20 % por 7 dias',
      gravidade: 'warning',
      prazo: '7',
    },
    {
      id: 'mortalidade',
      alerta: 'Mortalidade acima da meta',
      limite: '> 2 % ao ano (12 meses)',
      gravidade: 'danger',
      prazo: '3',
    },
    {
      id: 'estoque',
      alerta: 'Estoque acaba antes da compra',
      limite: 'dura < 10 dias',
      gravidade: 'warning',
      prazo: '5',
    },
    {
      id: 'entrega-atrasada',
      alerta: 'Entrega do consultor atrasada',
      limite: 'passou da data combinada',
      gravidade: 'warning',
      prazo: 'PAN 15 · fechamento 10',
    },
  ],
};

export const SAUDE: ConteudoDaSaude = {
  tipo: 'saude',
  pesos: [
    {
      id: 'resultados',
      rotulo: 'Resultados (metas do núcleo e opcionais)',
      percentual: 45,
      restricao: '',
    },
    {
      id: 'alertas',
      rotulo: 'Alertas abertos (pesados por gravidade)',
      percentual: 25,
      restricao: '',
    },
    {
      id: 'rotina',
      rotulo: 'Rotina (lançamentos em dia, ações concluídas)',
      percentual: 15,
      restricao: '',
    },
    {
      id: 'satisfacao',
      rotulo: 'Satisfação (NPS + notas rápidas)',
      percentual: 15,
      restricao: 'só gestor e diretoria veem',
    },
  ],
  tempos: [
    {
      rotulo: 'PAN (plano anual de nutrição)',
      horas: '4 h',
    },
    {
      rotulo: 'Relatório de visita',
      horas: '1,5 h',
    },
    {
      rotulo: 'Planejamento alimentar',
      horas: '3 h',
    },
    {
      rotulo: 'Fechamento mensal',
      horas: '2 h',
    },
  ],
  capacidades: [
    {
      rotulo: 'Consultor em tempo integral',
      horas: '140 h/mês',
    },
    {
      rotulo: 'Meio período',
      horas: '70 h/mês',
    },
    {
      rotulo: 'Em experiência',
      horas: '100 h/mês',
    },
  ],
};
