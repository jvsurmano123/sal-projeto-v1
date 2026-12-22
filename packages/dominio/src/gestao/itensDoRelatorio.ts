import { textoDaMedida, textoDoAlvo, type MedidaDoItem } from '../padroes/medidaDoItem.ts';
import { fotosDoItem, type EscolhaDeFoto, type FotoDaVisita, type FotoNoRelatorio } from './fotosDoRelatorio.ts';
import type { MedidaRespondida, SituacaoDoItem } from './respostaDoItem.ts';
import type { ItemDoRoteiro } from './roteiroDaVisita.ts';
import { roteiroRespondido, type PerguntaRespondida, type RoteiroPublicado } from './roteiroPublicado.ts';

export type PastoDaVisita = { readonly id: string; readonly nome: string };

export type MedidaNoRelatorio = { readonly pasto: string | null; readonly valor: number; readonly texto: string };

export type ItemNoRelatorio = {
  readonly chave: string;
  readonly itemId: string | null;
  readonly pergunta: string;
  readonly situacao: SituacaoDoItem | null;
  readonly medidas: ReadonlyArray<MedidaNoRelatorio>;
  readonly alvo: string | null;
  readonly observacao: string;
  readonly fotos: ReadonlyArray<FotoNoRelatorio>;
  readonly naLinhaSemProblema: boolean;
};

export type FontesDosItens = {
  readonly visita: { readonly roteiro: ReadonlyArray<ItemDoRoteiro> };
  readonly roteiro: RoteiroPublicado | null;
  readonly fotos: ReadonlyArray<FotoDaVisita>;
  readonly pastos: ReadonlyArray<PastoDaVisita>;
  readonly guardado: { readonly fotos: ReadonlyArray<EscolhaDeFoto> } | null;
};

export const PASTO_SEM_NOME = 'Pasto sem nome';

type ItemLido = Pick<ItemNoRelatorio, 'chave' | 'itemId' | 'pergunta' | 'situacao' | 'observacao'> & {
  readonly medida: MedidaDoItem | null;
  readonly respondidas: ReadonlyArray<MedidaRespondida>;
};

const ORDEM_DAS_SITUACOES: Readonly<Record<SituacaoDoItem, number>> = { problema: 0, atencao: 1, ok: 2 };
const SEM_SITUACAO = 3;

function daPergunta({ itemId, pergunta, medida, resposta }: PerguntaRespondida): ReadonlyArray<ItemLido> {
  if (resposta === null) return [];
  const { situacao, observacao, medidas } = resposta;
  return [
    { chave: itemId, itemId, pergunta, situacao, medida, observacao: observacao ?? '', respondidas: medidas ?? [] },
  ];
}

function foraDoRoteiro(item: ItemDoRoteiro, posicao: number): ItemLido {
  const itemId = item.doCelular?.itemId ?? null;
  return {
    chave: itemId ?? `escritorio-${String(posicao)}`,
    itemId,
    pergunta: item.item,
    situacao: item.resposta,
    medida: null,
    observacao: item.observacao,
    respondidas: item.medidas ?? [],
  };
}

function medidaNoRelatorio(
  medida: MedidaDoItem | null,
  { pastoId, valor }: MedidaRespondida,
  pastos: ReadonlyArray<PastoDaVisita>,
): MedidaNoRelatorio {
  const pasto = pastoId === null ? null : (pastos.find(({ id }) => id === pastoId)?.nome ?? PASTO_SEM_NOME);
  const texto = textoDaMedida(medida, valor);
  return { pasto, valor, texto: pasto === null ? texto : `${pasto} · ${texto}` };
}

function temConteudo({ situacao, observacao, respondidas }: ItemLido): boolean {
  return situacao !== null || observacao.trim() !== '' || respondidas.length > 0;
}

function paraORelatorio(lido: ItemLido, { fotos, pastos, guardado }: FontesDosItens): ItemNoRelatorio {
  const { medida, respondidas, ...item } = lido;
  const doItem = item.itemId === null ? [] : fotosDoItem(item, fotos, guardado?.fotos ?? []);
  const semDestaque = item.observacao.trim() === '' && !doItem.some(({ vai }) => vai);
  return {
    ...item,
    medidas: respondidas.map((respondida) => medidaNoRelatorio(medida, respondida, pastos)),
    alvo: textoDoAlvo(medida),
    fotos: doItem,
    naLinhaSemProblema: item.situacao === 'ok' && semDestaque,
  };
}

function ordem({ situacao }: ItemLido): number {
  return situacao === null ? SEM_SITUACAO : ORDEM_DAS_SITUACOES[situacao];
}

export function itensDoRelatorio(fontes: FontesDosItens): ReadonlyArray<ItemNoRelatorio> {
  const respondido = roteiroRespondido(fontes.visita.roteiro, fontes.roteiro);
  return [...respondido.perguntas.flatMap(daPergunta), ...respondido.foraDoRoteiro.map(foraDoRoteiro)]
    .filter(temConteudo)
    .toSorted((um, outro) => ordem(um) - ordem(outro))
    .map((lido) => paraORelatorio(lido, fontes));
}

export function textoDasMedidas({ medidas }: Pick<ItemNoRelatorio, 'medidas'>): string {
  return medidas.map(({ texto }) => texto).join(' · ');
}

export function linhaSemProblema(itens: ReadonlyArray<ItemNoRelatorio>): string {
  return itens
    .map((item) => (item.medidas.length === 0 ? item.pergunta : `${item.pergunta}: ${textoDasMedidas(item)}`))
    .join(' · ');
}
