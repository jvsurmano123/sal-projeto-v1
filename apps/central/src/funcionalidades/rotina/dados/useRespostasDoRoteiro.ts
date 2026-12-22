import type { CanalDaGestao } from '@central/aplicacao';
import type { PerguntaRespondida } from '@central/dominio';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useEnvio, type SituacaoDoEnvio } from '../../comum';
import { comNovaTentativa } from './envioDoRelatorio.ts';
import { faltaNaResposta, respostaParaEnviar, type RespostaEmEdicao } from './respostasEmEdicao.ts';
import { textoDaMedidaRecusada } from './textosDasRecusas.ts';
import { useRascunhosDoRoteiro } from './useRascunhosDoRoteiro.ts';

export function useRespostasDoRoteiro(
  chave: { readonly visitaId: string; readonly usuarioId: string },
  perguntas: ReadonlyArray<PerguntaRespondida>,
  reler: () => Promise<unknown>,
) {
  const { gestao } = useCasosDeUso();
  const rascunhos = useRascunhosDoRoteiro(chave);
  const { situacaoDe, edicaoDe, superadaDe } = rascunhos;
  const enviadas = useRef<ReadonlyMap<string, RespostaEmEdicao>>(new Map());
  const [aviso, setAviso] = useState<'nenhum' | 'trocada'>('nenhum');
  const [medidaRecusada, setMedidaRecusada] = useState<string | null>(null);
  const enviarRespostas: CanalDaGestao['enviarVisita'] = async (pedido) => {
    const enviado = await comNovaTentativa(gestao.enviarVisita, gestao.novoId)(pedido);
    setMedidaRecusada(enviado.ok ? null : textoDaMedidaRecusada(enviado.erro));
    return enviado;
  };
  const aoGravar = async () => {
    if ((await reler()) !== null) rascunhos.tirarEnviadas(enviadas.current);
  };
  const { situacao, enviar } = useEnvio(() => void aoGravar());
  const naTela: SituacaoDoEnvio =
    situacao.tipo === 'falhou' && medidaRecusada !== null ? { tipo: 'falhou', texto: medidaRecusada } : situacao;
  const mudadas = perguntas.filter((pergunta) => situacaoDe(pergunta) === 'mudada');
  const completas = mudadas.filter((pergunta) => faltaNaResposta(pergunta, edicaoDe(pergunta)) === null);
  return {
    situacao: naTela,
    aviso,
    edicaoDe,
    situacaoDe,
    superadaDe,
    mudadas: mudadas.length,
    completas: completas.length,
    superadas: perguntas.filter((pergunta) => superadaDe(pergunta) !== null).length,
    ficarComANova: rascunhos.descartar,
    ficarComAMinha: rascunhos.colocar,
    mudar: (pergunta: PerguntaRespondida, mudanca: Partial<RespostaEmEdicao>) => {
      setAviso('nenhum');
      rascunhos.colocar(pergunta, { ...edicaoDe(pergunta), ...mudanca });
    },
    salvar: () => {
      const respostas = completas.flatMap((pergunta) => respostaParaEnviar(pergunta.itemId, edicaoDe(pergunta)));
      enviadas.current = new Map(completas.map((pergunta) => [pergunta.itemId, edicaoDe(pergunta)]));
      rascunhos.marcarEnviadas(enviadas.current);
      setAviso(completas.some(({ resposta }) => resposta !== null) ? 'trocada' : 'nenhum');
      enviar(enviarRespostas, {
        id: chave.visitaId,
        comando: { tipo: 'responder_itens', respostas },
      });
    },
  };
}

export type RespostasDoRoteiro = ReturnType<typeof useRespostasDoRoteiro>;
