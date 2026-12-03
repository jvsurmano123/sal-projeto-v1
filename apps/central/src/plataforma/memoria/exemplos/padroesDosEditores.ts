import type {
  CausasERacasDeExemplo,
  PopDeExemplo,
  RoteiroDeExemplo,
  SaudeDeExemplo,
  TrilhaDeExemplo,
} from '../../../funcionalidades/padroes-maxima/portas.ts';

export const saudeDeExemplo: SaudeDeExemplo = {
  documento: { versaoPublicada: 2, baseadoEm: 'v2', modoInicial: 'rascunho', alteracoesIniciais: 0, detalhe: '' },
  pesos: [
    {
      id: 'resultados',
      rotulo: 'Resultados (metas do núcleo e opcionais)',
      percentual: 45,
      original: 45,
      restricao: '',
    },
    { id: 'alertas', rotulo: 'Alertas abertos (pesados por gravidade)', percentual: 25, original: 25, restricao: '' },
    {
      id: 'rotina',
      rotulo: 'Rotina (lançamentos em dia, ações concluídas)',
      percentual: 15,
      original: 15,
      restricao: '',
    },
    {
      id: 'satisfacao',
      rotulo: 'Satisfação (NPS + notas rápidas)',
      percentual: 15,
      original: 10,
      restricao: 'só gestor e diretoria veem',
    },
  ],
  tempos: [
    { rotulo: 'PAN (plano anual de nutrição)', horas: '4 h' },
    { rotulo: 'Relatório de visita', horas: '1,5 h' },
    { rotulo: 'Planejamento alimentar', horas: '3 h' },
    { rotulo: 'Fechamento mensal', horas: '2 h' },
  ],
  capacidades: [
    { rotulo: 'Consultor em tempo integral', horas: '140 h/mês' },
    { rotulo: 'Meio período', horas: '70 h/mês' },
    { rotulo: 'Em experiência', horas: '100 h/mês' },
  ],
  previa: { notaAntes: 71, notaDepois: 69, vermelhoAntes: 5, vermelhoDepois: 7, mudamDeFaixa: 9 },
};

export const roteiroDeExemplo: RoteiroDeExemplo = {
  documento: {
    versaoPublicada: 6,
    baseadoEm: 'v6 · 5 seções, 23 itens',
    modoInicial: 'rascunho',
    alteracoesIniciais: 2,
    detalhe: 'Visitas já abertas seguem a versão em que começaram',
  },
  totalDeItens: 23,
  tiposDeResposta: [
    'Ok · Atenção · Problema',
    'Número · alvo',
    'Calculado pelo sistema · confirmar',
    'Número (cm) · por pasto',
    'Escala 0–5',
  ],
  secoes: [
    {
      id: 'cocho',
      titulo: '1 · Cocho e suplemento',
      quantidade: 5,
      itens: [
        {
          id: 'cocho-limpo',
          pergunta: 'Cocho limpo e sem sobra velha',
          tipo: 'Ok · Atenção · Problema',
          detalheDoTipo: 'Ok · Atenção · Problema',
          marca: 'Foto se problema',
          situacao: 'normal',
          sugereAcao: 'nao',
          fotoObrigatoria: 'nao',
          recomendacaoLigada: 'Limpar e cobrir cocho',
        },
        {
          id: 'espaco-cocho',
          pergunta: 'Espaço de cocho por cabeça (cm)',
          tipo: 'Número · alvo',
          detalheDoTipo: 'Número · alvo ≥ 30',
          marca: 'Gera ação se < alvo',
          situacao: 'normal',
          sugereAcao: 'sim',
          fotoObrigatoria: 'nao',
          recomendacaoLigada: '',
        },
        {
          id: 'consumo-pan',
          pergunta: 'Consumo bate com o PAN (± 10%)',
          tipo: 'Calculado pelo sistema · confirmar',
          detalheDoTipo: 'Calculado · confirmar',
          marca: 'Novo',
          situacao: 'novo',
          sugereAcao: 'sim',
          fotoObrigatoria: 'nao',
          recomendacaoLigada: 'Ajustar oferta de proteinado',
        },
      ],
    },
    {
      id: 'pastagem',
      titulo: '2 · Pastagem',
      quantidade: 6,
      itens: [
        {
          id: 'altura-pasto',
          pergunta: 'Altura do pasto na entrada e na saída',
          tipo: 'Número (cm) · por pasto',
          detalheDoTipo: 'Número (cm) · por pasto',
          marca: 'Foto obrigatória',
          situacao: 'normal',
          sugereAcao: 'nao',
          fotoObrigatoria: 'sim',
          recomendacaoLigada: 'Vedar pasto para recuperar',
        },
        {
          id: 'invasoras',
          pergunta: 'Invasoras (nível 0 a 5)',
          tipo: 'Escala 0–5',
          detalheDoTipo: 'Escala 0–5',
          marca: 'Gera ação se ≥ 3',
          situacao: 'normal',
          sugereAcao: 'sim',
          fotoObrigatoria: 'nao',
          recomendacaoLigada: '',
        },
      ],
    },
    { id: 'outras', titulo: '3 · Rebanho · 4 · Sanidade · 5 · Instalações', quantidade: 12, itens: [] },
  ],
};

export const popDeExemplo: PopDeExemplo = {
  documento: {
    versaoPublicada: 3,
    baseadoEm: 'v3',
    modoInicial: 'rascunho',
    alteracoesIniciais: 0,
    detalhe: 'aparece no campo em "Como fazer" (só online)',
  },
  codigo: 'POP-07',
  titulo: 'Fabricação de proteinado (batida)',
  blocos: [
    {
      tipo: 'texto',
      texto:
        'Para que serve: garantir a mistura certa do Proteinado Seca 40 na fábrica da fazenda. Use para batidas de 1.000 kg.',
    },
    {
      tipo: 'passo',
      texto: 'Pese o núcleo (400 kg) e o milho moído (600 kg) separados.',
      foto: 'foto · balança da fábrica',
    },
    { tipo: 'passo', texto: 'Coloque metade do milho, depois o núcleo, depois o resto do milho.', foto: '' },
    { tipo: 'atencao', texto: 'Atenção: não misture ureia sem orientação do consultor.' },
    { tipo: 'passo', texto: 'Misture por 5 minutos e lance a batida no app (Batida).', foto: '' },
  ],
  modulosDoCampo: ['Batida', 'Distribuição', 'Estoque', 'Sanitário'],
  moduloDoCampo: 'Batida',
  quemVe: ['Suplementador', 'Capataz'],
  midia: '2 fotos · 1 vídeo de 1:40 (comprimido para 18 MB). Só abre com sinal (D-603).',
  vinculo: 'Insumo: Proteinado Seca 40 (T-604)',
};

export const causasERacasDeExemplo: CausasERacasDeExemplo = {
  documento: { versaoPublicada: 5, baseadoEm: 'v5', modoInicial: 'publicado', alteracoesIniciais: 0, detalhe: '' },
  totalDeCausas: 14,
  totalDeRacas: 22,
  causas: [
    { id: 'c1', nome: 'Picada de cobra', usadaEm: 212, ativa: 'sim' },
    { id: 'c2', nome: 'Tristeza parasitária', usadaEm: 488, ativa: 'sim' },
    { id: 'c3', nome: 'Intoxicação por planta (antiga)', usadaEm: 37, ativa: 'nao' },
  ],
  racas: [
    { id: 'r1', nome: 'Nelore', usadaEm: 1840, ativa: 'sim' },
    { id: 'r2', nome: 'Angus', usadaEm: 320, ativa: 'sim' },
    { id: 'r3', nome: 'Cruzado', usadaEm: 960, ativa: 'sim' },
  ],
};

export const trilhaDeExemplo: TrilhaDeExemplo = {
  documento: { versaoPublicada: 2, baseadoEm: 'v2', modoInicial: 'rascunho', alteracoesIniciais: 1, detalhe: '' },
  artigos: [
    { id: 'a1', titulo: 'Como ler o PBC', trilha: 'Primeiro mês', publico: 'Consultor novo', situacao: 'normal' },
    { id: 'a2', titulo: 'Montar o PAN da seca', trilha: 'Primeiro mês', publico: 'Consultor novo', situacao: 'normal' },
    {
      id: 'a3',
      titulo: 'Lançar a distribuição sem sinal',
      trilha: 'Ajuda do app',
      publico: 'Fazenda',
      situacao: 'alterado',
    },
  ],
  nota: 'Artigos com público "Fazenda" aparecem na Central de ajuda (T-410); os de consultor, na trilha de formação.',
};
