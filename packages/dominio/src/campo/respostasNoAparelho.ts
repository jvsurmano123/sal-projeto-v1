import type { RespostaDoItem } from '../gestao/respostaDoItem.ts';
import {
  comUmaRespostaPorPergunta,
  PERGUNTA_SEM_TEXTO,
  respostaDoItem,
  type ItemDoRoteiro,
} from '../gestao/roteiroDaVisita.ts';
import type { LancamentoNaFila } from './fotoDoAparelho.ts';
import type { PayloadsDaVisita } from './payloadsDaVisita.ts';

const FORA_DA_VISITA: ReadonlyArray<LancamentoNaFila['situacao']> = ['recusado', 'rejeitado', 'anulado'];

type VisitaDoAutor = { readonly visitaId: string; readonly autorId: string };

function lancamentosDaVisita(fila: ReadonlyArray<LancamentoNaFila>, { visitaId, autorId }: VisitaDoAutor) {
  return fila
    .filter((item) => item.autorId === autorId && !FORA_DA_VISITA.includes(item.situacao))
    .map(({ lancamento }) => lancamento)
    .filter(({ payload }) => 'visitaId' in payload && payload.visitaId === visitaId);
}

export function itemDoPayload(payload: PayloadsDaVisita['roteiro_item']): ItemDoRoteiro {
  const { itemId, situacao, fotoRef, em, medidas, observacao, quantidadeDeFotos, fotosDescartadas } = payload;
  return {
    item: PERGUNTA_SEM_TEXTO,
    resposta: situacao,
    observacao: observacao ?? '',
    ...(observacao === '' ? { observacaoLimpa: true } : {}),
    ...(medidas === undefined ? {} : { medidas }),
    ...(quantidadeDeFotos === undefined ? {} : { quantidadeDeFotos }),
    ...(fotosDescartadas === undefined ? {} : { fotosDescartadas }),
    doCelular: { itemId, fotoRef, em },
  };
}

export function respostasNoAparelho(
  fila: ReadonlyArray<LancamentoNaFila>,
  visita: VisitaDoAutor,
): ReadonlyMap<string, RespostaDoItem> {
  const itens = lancamentosDaVisita(fila, visita).flatMap((lancamento) =>
    lancamento.tipo === 'roteiro_item' ? [itemDoPayload(lancamento.payload)] : [],
  );
  return new Map(
    comUmaRespostaPorPergunta(itens).flatMap((item) => {
      const resposta = respostaDoItem(item);
      return resposta === null ? [] : [[resposta.itemId, resposta]];
    }),
  );
}

export function roteiroVersaoNoAparelho(fila: ReadonlyArray<LancamentoNaFila>, visita: VisitaDoAutor): string | null {
  const aberta = lancamentosDaVisita(fila, visita).find(({ tipo }) => tipo === 'visita_aberta');
  return aberta?.tipo === 'visita_aberta' ? (aberta.payload.roteiroVersaoId ?? null) : null;
}
