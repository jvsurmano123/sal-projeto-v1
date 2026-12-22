import type { PerguntaRespondida } from '@central/dominio';
import { useEffect, useState } from 'react';
import {
  criarGuardaDoRoteiro,
  situacaoDoRascunho,
  type RascunhoDaResposta,
  type RascunhosDoRoteiro,
} from './rascunhoDoRoteiro.ts';
import { edicaoDaPergunta, type RespostaEmEdicao } from './respostasEmEdicao.ts';

export type RespostaSuperada = {
  readonly minha: RespostaEmEdicao;
  readonly nova: RespostaEmEdicao;
};

function semOs(rascunhos: RascunhosDoRoteiro, fora: (itemId: string, rascunho: RascunhoDaResposta) => boolean) {
  return new Map([...rascunhos].filter(([itemId, rascunho]) => !fora(itemId, rascunho)));
}

function sobrasDosRascunhos(rascunhos: RascunhosDoRoteiro, perguntas: ReadonlyArray<PerguntaRespondida>) {
  return [...rascunhos].flatMap(([itemId, rascunho]) => {
    const pergunta = perguntas.find((outra) => outra.itemId === itemId);
    const servidor = pergunta === undefined ? rascunho.bases[0] : edicaoDaPergunta(pergunta);
    const situacao = situacaoDoRascunho(rascunho, servidor);
    return situacao === 'mudada' || situacao === 'superada' ? [{ itemId, pergunta, edicao: rascunho.edicao }] : [];
  });
}

export function useRascunhosDoRoteiro(chave: { readonly visitaId: string; readonly usuarioId: string }) {
  const [guarda] = useState(() => criarGuardaDoRoteiro(chave.visitaId, chave.usuarioId));
  const [rascunhos, setRascunhos] = useState(guarda.ler);
  useEffect(() => {
    guarda.guardar(rascunhos);
  }, [guarda, rascunhos]);
  const situacaoDe = (pergunta: PerguntaRespondida) => {
    const rascunho = rascunhos.get(pergunta.itemId);
    return rascunho === undefined ? 'igual' : situacaoDoRascunho(rascunho, edicaoDaPergunta(pergunta));
  };
  const edicaoDe = (pergunta: PerguntaRespondida): RespostaEmEdicao => {
    const nova = edicaoDaPergunta(pergunta);
    const situacao = situacaoDe(pergunta);
    if (situacao === 'superada' || situacao === 'sem_mudanca') return nova;
    return rascunhos.get(pergunta.itemId)?.edicao ?? nova;
  };
  const colocar = (pergunta: PerguntaRespondida, edicao: RespostaEmEdicao) => {
    setRascunhos((antes) => {
      const servidor = edicaoDaPergunta(pergunta);
      const anterior = antes.get(pergunta.itemId);
      const segue = anterior !== undefined && situacaoDoRascunho(anterior, servidor) === 'mudada';
      return new Map([...antes, [pergunta.itemId, { edicao, bases: segue ? anterior.bases : [servidor] }]]);
    });
  };
  return {
    situacaoDe,
    edicaoDe,
    colocar,
    superadaDe: (pergunta: PerguntaRespondida): RespostaSuperada | null => {
      const rascunho = rascunhos.get(pergunta.itemId);
      if (rascunho === undefined || situacaoDe(pergunta) !== 'superada') return null;
      return { minha: rascunho.edicao, nova: edicaoDaPergunta(pergunta) };
    },
    sobras: (perguntas: ReadonlyArray<PerguntaRespondida>) => sobrasDosRascunhos(rascunhos, perguntas),
    descartarTudo: () => {
      setRascunhos(new Map());
    },
    descartar: (itemId: string) => {
      setRascunhos((antes) => semOs(antes, (outro) => outro === itemId));
    },
    marcarEnviadas: (enviadas: ReadonlyMap<string, RespostaEmEdicao>) => {
      setRascunhos(
        (antes) =>
          new Map(
            [...antes].map(([itemId, rascunho]) => {
              const enviada = enviadas.get(itemId);
              return [
                itemId,
                enviada === undefined ? rascunho : { ...rascunho, bases: [...rascunho.bases, enviada] },
              ] as const;
            }),
          ),
      );
    },
    tirarEnviadas: (enviadas: ReadonlyMap<string, RespostaEmEdicao>) => {
      setRascunhos((antes) => semOs(antes, (itemId, { edicao }) => enviadas.get(itemId) === edicao));
    },
  };
}
