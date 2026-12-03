import type { RascunhoDaVoz, TranscritorDaVoz } from '@central/aplicacao';

const EXEMPLOS: Readonly<Record<string, RascunhoDaVoz>> = {
  distribuicao: {
    transcricao: 'Coloquei sete sacos no cocho do Buriti, cocho estava limpo.',
    campos: { sacos: '7', observacao: 'Cocho estava limpo.' },
    exemplo: true,
  },
  morte: {
    transcricao: 'Morreu um garrote no pasto da Mata, foi picada de cobra.',
    campos: { cabecas: '1', observacao: 'Picada de cobra.' },
    exemplo: true,
  },
};

const PADRAO: RascunhoDaVoz = {
  transcricao: 'Texto de exemplo: a transcrição de verdade ainda não está ligada.',
  campos: {},
  exemplo: true,
};

export const transcritorDaVozExemplo: TranscritorDaVoz = {
  transcrever: (tela) => Promise.resolve(EXEMPLOS[tela] ?? PADRAO),
};
