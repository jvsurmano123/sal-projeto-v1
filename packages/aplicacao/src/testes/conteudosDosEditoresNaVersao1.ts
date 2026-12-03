import type {
  ConteudoDaTrilha,
  ConteudoDasRecomendacoes,
  ConteudoDoRoteiroDeVisita,
  ConteudoDosPops,
} from '@central/dominio';

export const ROTEIRO_DE_VISITA: ConteudoDoRoteiroDeVisita = {
  tipo: 'roteiro_visita',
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
      itens: [
        {
          id: 'cocho-limpo',
          pergunta: 'Cocho limpo e sem sobra velha',
          tipo: 'Ok · Atenção · Problema',
          detalheDoTipo: 'Ok · Atenção · Problema',
          marca: 'Foto se problema',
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
          sugereAcao: 'sim',
          fotoObrigatoria: 'nao',
          recomendacaoLigada: '',
        },
      ],
    },
    {
      id: 'pastagem',
      titulo: '2 · Pastagem',
      itens: [
        {
          id: 'altura-pasto',
          pergunta: 'Altura do pasto na entrada e na saída',
          tipo: 'Número (cm) · por pasto',
          detalheDoTipo: 'Número (cm) · por pasto',
          marca: 'Foto obrigatória',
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
          sugereAcao: 'sim',
          fotoObrigatoria: 'nao',
          recomendacaoLigada: '',
        },
      ],
    },
  ],
};

export const RECOMENDACOES: ConteudoDasRecomendacoes = {
  tipo: 'recomendacoes',
  itens: [
    {
      id: 'limpar-cocho',
      titulo: 'Limpar e cobrir cocho',
      area: 'Cocho',
      gatilho: 'Cocho "problema" · sujo ou molhado',
      texto: 'Retirar sobra molhada e cobrir antes das águas; refazer a leitura em 7 dias.',
    },
    {
      id: 'vedar-pasto',
      titulo: 'Vedar pasto para recuperar',
      area: 'Pasto',
      gatilho: 'Altura de saída < 15 cm',
      texto: 'Tirar o lote e vedar por 30 a 45 dias; avaliar de novo na próxima visita.',
    },
    {
      id: 'ajustar-cocho',
      titulo: 'Ajustar quantidade no cocho',
      area: 'Nutrição',
      gatilho: 'Consumo fora da tolerância',
      texto: 'Rever sacos por dia com o suplementador; conferir a contagem de cabeças.',
    },
  ],
};

export const POPS: ConteudoDosPops = {
  tipo: 'pops',
  pops: [
    {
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
          foto: '',
        },
        {
          tipo: 'passo',
          texto: 'Coloque metade do milho, depois o núcleo, depois o resto do milho.',
          foto: '',
        },
        {
          tipo: 'atencao',
          texto: 'Atenção: não misture ureia sem orientação do consultor.',
        },
        {
          tipo: 'passo',
          texto: 'Misture por 5 minutos e lance a batida no app (Batida).',
          foto: '',
        },
      ],
      moduloDoCampo: 'Batida',
      quemVe: ['Suplementador', 'Capataz'],
      midia: '',
      vinculo: 'Insumo: Proteinado Seca 40 (T-604)',
    },
  ],
};

export const TRILHA: ConteudoDaTrilha = {
  tipo: 'trilha',
  artigos: [
    {
      id: 'ler-pbc',
      titulo: 'Como ler o PBC',
      trilha: 'Primeiro mês',
      publico: 'Consultor novo',
    },
    {
      id: 'pan-seca',
      titulo: 'Montar o PAN da seca',
      trilha: 'Primeiro mês',
      publico: 'Consultor novo',
    },
    {
      id: 'distribuicao-sem-sinal',
      titulo: 'Lançar a distribuição sem sinal',
      trilha: 'Ajuda do app',
      publico: 'Fazenda',
    },
  ],
};
