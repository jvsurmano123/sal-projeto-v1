import type { PerguntaRespondida } from '@central/dominio';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useEnvio } from '../../comum';
import { comNovaTentativa } from './envioDoRelatorio.ts';
import {
  edicaoDaPergunta,
  faltaNaResposta,
  mesmaResposta,
  respostaParaEnviar,
  type RespostaEmEdicao,
} from './respostasEmEdicao.ts';

type Edicoes = ReadonlyMap<string, RespostaEmEdicao>;

export function useRespostasDoRoteiro(
  visitaId: string,
  perguntas: ReadonlyArray<PerguntaRespondida>,
  reler: () => Promise<unknown>,
) {
  const { gestao } = useCasosDeUso();
  const [edicoes, setEdicoes] = useState<Edicoes>(new Map());
  const enviadas = useRef<Edicoes>(new Map());
  const [aviso, setAviso] = useState<'nenhum' | 'trocada'>('nenhum');
  const aoGravar = async () => {
    if ((await reler()) === null) return;
    setEdicoes((antes) => new Map([...antes].filter(([itemId, edicao]) => enviadas.current.get(itemId) !== edicao)));
  };
  const { situacao, enviar } = useEnvio(() => void aoGravar());
  const edicaoDe = (pergunta: PerguntaRespondida) => edicoes.get(pergunta.itemId) ?? edicaoDaPergunta(pergunta);
  const mudadas = perguntas.filter((pergunta) => !mesmaResposta(edicaoDe(pergunta), edicaoDaPergunta(pergunta)));
  const completas = mudadas.filter((pergunta) => faltaNaResposta(pergunta, edicaoDe(pergunta)) === null);
  return {
    situacao,
    aviso,
    edicaoDe,
    mudadas: mudadas.length,
    completas: completas.length,
    mudar: (pergunta: PerguntaRespondida, mudanca: Partial<RespostaEmEdicao>) => {
      setAviso('nenhum');
      setEdicoes((antes) => {
        const atual = antes.get(pergunta.itemId) ?? edicaoDaPergunta(pergunta);
        return new Map([...antes, [pergunta.itemId, { ...atual, ...mudanca }]]);
      });
    },
    salvar: () => {
      const respostas = completas.flatMap((pergunta) => respostaParaEnviar(pergunta.itemId, edicaoDe(pergunta)));
      enviadas.current = new Map(completas.map((pergunta) => [pergunta.itemId, edicaoDe(pergunta)]));
      setAviso(completas.some(({ resposta }) => resposta !== null) ? 'trocada' : 'nenhum');
      enviar(comNovaTentativa(gestao.enviarVisita, gestao.novoId), {
        id: visitaId,
        comando: { tipo: 'responder_itens', respostas },
      });
    },
  };
}

export type RespostasDoRoteiro = ReturnType<typeof useRespostasDoRoteiro>;
