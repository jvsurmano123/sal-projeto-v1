export type GuiaDeExemplo = {
  readonly id: string;
  readonly titulo: string;
  readonly assunto: string;
  readonly referencia: string;
  readonly duracao: string;
  readonly passos: ReadonlyArray<string>;
  readonly blocos?: ReadonlyArray<import('@central/dominio').BlocoDoProcedimento>;
};

export const GUIAS_DE_EXEMPLO: ReadonlyArray<GuiaDeExemplo> = [
  {
    id: 'distribuicao',
    titulo: 'Abastecer o cocho',
    assunto: 'Distribuição',
    referencia: 'POP 04 · versão 2 · Máxima',
    duracao: '2:40',
    passos: [
      'Limpe a sobra velha e a água parada.',
      'Coloque os sacos da instrução. Se faltar, lance o que colocou.',
      'Feche os sacos vazios e leve embora.',
      'Lance no app perto do cocho (guarda a localização).',
    ],
  },
  {
    id: 'chuva',
    titulo: 'Como ler o pluviômetro',
    assunto: 'Chuva',
    referencia: 'POP 07 · versão 1 · Máxima',
    duracao: '1:10',
    passos: [
      'Leia o nível antes de esvaziar o pluviômetro.',
      'Digite os milímetros em Pasto, Chuva.',
      'Se não leu, deixe em branco: fica "não lido".',
    ],
  },
  {
    id: 'sanitario',
    titulo: 'Como dar baixa no sanitário',
    assunto: 'Sanitário',
    referencia: 'POP 11 · versão 3 · Máxima',
    duracao: '2:05',
    passos: [
      'Abra Sanitário e ache o lote.',
      'Confira quantas cabeças foram feitas.',
      'Toque em Salvar. Se foi parte do lote, mude a quantidade.',
    ],
  },
];
