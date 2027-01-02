import { medidaDoItem, type MedidaDoItem } from '../padroes/medidaDoItem.ts';
import type { ConteudoDoRoteiroDeVisita, SimOuNao } from '../padroes/padroesDocumentais.ts';
import type { RespostaDoItem } from './respostaDoItem.ts';
import { respostaDoItem, roteiroAMostrar, type ItemDoRoteiro } from './roteiroDaVisita.ts';
import type { Visita } from './visita.ts';

export type RoteiroPublicado = {
  readonly versaoId: string;
  readonly numero: number;
  readonly valeDesde: number;
  readonly conteudo: ConteudoDoRoteiroDeVisita;
};

export type PerguntaRespondida = {
  readonly itemId: string;
  readonly secao: string;
  readonly pergunta: string;
  readonly medida: MedidaDoItem | null;
  readonly sugereAcao: SimOuNao;
  readonly fotoObrigatoria: SimOuNao;
  readonly resposta: RespostaDoItem | null;
};

export type RoteiroRespondido = {
  readonly perguntas: ReadonlyArray<PerguntaRespondida>;
  readonly foraDoRoteiro: ReadonlyArray<ItemDoRoteiro>;
};

export type VisitaComRoteiro = Pick<Visita, 'roteiro' | 'checkinEm' | 'roteiroVersaoId'>;

export function roteiroVigente(publicados: ReadonlyArray<RoteiroPublicado>, instante: number): RoteiroPublicado | null {
  const doMaisNovo = publicados.toSorted((um, outro) => outro.valeDesde - um.valeDesde || outro.numero - um.numero);
  return doMaisNovo.find(({ valeDesde }) => valeDesde <= instante) ?? doMaisNovo.at(-1) ?? null;
}

function comecouEm({ checkinEm, roteiro }: VisitaComRoteiro): number | null {
  if (checkinEm !== null) return Date.parse(checkinEm);
  const respondidas = roteiro.flatMap(({ doCelular }) => (doCelular === undefined ? [] : [Date.parse(doCelular.em)]));
  return respondidas.length === 0 ? null : Math.min(...respondidas);
}

export function roteiroDaVisita(
  visita: VisitaComRoteiro,
  publicados: ReadonlyArray<RoteiroPublicado>,
  agora: number,
): RoteiroPublicado | null {
  const fixado = publicados.find(({ versaoId }) => versaoId === visita.roteiroVersaoId);
  return fixado ?? roteiroVigente(publicados, comecouEm(visita) ?? agora);
}

export function roteiroRespondido(
  roteiro: ReadonlyArray<ItemDoRoteiro>,
  publicado: RoteiroPublicado | null,
): RoteiroRespondido {
  const itens = roteiroAMostrar(roteiro);
  const respostas = new Map(
    itens.flatMap((item) => (item.doCelular === undefined ? [] : [[item.doCelular.itemId, item]])),
  );
  const perguntas = (publicado?.conteudo.secoes ?? []).flatMap((secao) =>
    secao.itens.map((item) => {
      const respondido = respostas.get(item.id);
      return {
        itemId: item.id,
        secao: secao.titulo,
        pergunta: item.pergunta,
        medida: medidaDoItem(item),
        sugereAcao: item.sugereAcao,
        fotoObrigatoria: item.fotoObrigatoria,
        resposta: respondido === undefined ? null : respostaDoItem(respondido),
      };
    }),
  );
  const noRoteiro = new Set(perguntas.map(({ itemId }) => itemId));
  return {
    perguntas,
    foraDoRoteiro: itens.filter(({ doCelular }) => doCelular === undefined || !noRoteiro.has(doCelular.itemId)),
  };
}
