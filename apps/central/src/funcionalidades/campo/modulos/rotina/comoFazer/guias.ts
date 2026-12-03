export type GuiaDeExemplo = {
  readonly id: string;
  readonly titulo: string;
  readonly duracao: string;
  readonly passos: ReadonlyArray<string>;
};

export const GUIAS_DE_EXEMPLO: ReadonlyArray<GuiaDeExemplo> = [
  {
    id: 'distribuicao',
    titulo: 'Como lançar a distribuição',
    duracao: '2 min',
    passos: [
      'Abra Distribuição e escolha o cocho.',
      'Informe os sacos colocados.',
      'Toque em Salvar. Funciona sem sinal.',
    ],
  },
  {
    id: 'chuva',
    titulo: 'Como ler o pluviômetro',
    duracao: '1 min',
    passos: [
      'Leia o nível antes de esvaziar o pluviômetro.',
      'Digite os milímetros em Pasto, Chuva.',
      'Se não leu, toque em Não lido.',
    ],
  },
  {
    id: 'sanitario',
    titulo: 'Como dar baixa no sanitário',
    duracao: '2 min',
    passos: [
      'Abra Sanitário e ache o lote.',
      'Confira quantas cabeças foram feitas.',
      'Toque em Dar baixa. Se foi parte do lote, mude a quantidade.',
    ],
  },
];
