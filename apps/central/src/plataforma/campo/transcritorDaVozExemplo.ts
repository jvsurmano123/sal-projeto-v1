import type { AudioDaVoz, RascunhoDaVoz, TranscritorDaVoz } from '@central/aplicacao';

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

function rascunhoDaTela(tela: string): RascunhoDaVoz {
  return EXEMPLOS[tela] ?? PADRAO;
}

export function criarTranscritorDaVozExemplo(): TranscritorDaVoz {
  let proximo = 0;
  const pendentes: AudioDaVoz[] = [];
  return {
    comecar: () => Promise.resolve(true),
    parar: (_, duracaoEmSegundos) => {
      proximo += 1;
      const audio = {
        id: `audio-exemplo-${String(proximo)}`,
        duracaoEmSegundos,
        gravadoEm: '2026-12-03T12:00:00.000Z',
      };
      pendentes.push(audio);
      return Promise.resolve(audio);
    },
    transcreverPendentes: (_, tela) => {
      const audios = pendentes.splice(0, pendentes.length);
      return Promise.resolve(audios.map((audio) => ({ audio, rascunho: rascunhoDaTela(tela) })));
    },
    transcrever: (tela) => Promise.resolve(rascunhoDaTela(tela)),
  };
}

export const transcritorDaVozExemplo = criarTranscritorDaVozExemplo();
