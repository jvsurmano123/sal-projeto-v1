import {
  valeSobre,
  type MedidaRespondida,
  type OrigemDaResposta,
  type RespostaDoItem,
  type RespostaNoComputador,
} from './respostaDoItem.ts';

export { RESPOSTAS_DO_ROTEIRO } from './respostaDoItem.ts';
export const PERGUNTA_SEM_TEXTO = 'Pergunta sem texto no roteiro publicado';

export type OrigemNoCelular = {
  readonly itemId: string;
  readonly fotoRef: string | null;
  readonly em: string;
  readonly recebidoEm?: string | undefined;
  readonly origem?: OrigemDaResposta | undefined;
};

export type ItemDoRoteiro = {
  readonly item: string;
  readonly resposta: RespostaDoItem['situacao'];
  readonly observacao: string;
  readonly doCelular?: OrigemNoCelular | undefined;
  readonly observacaoLimpa?: true | undefined;
  readonly medidas?: ReadonlyArray<MedidaRespondida> | undefined;
  readonly quantidadeDeFotos?: number | undefined;
  readonly fotosDescartadas?: number | undefined;
};

export type VersaoDoRoteiro = {
  readonly valeDesde: number;
  readonly perguntas: ReadonlyMap<string, string>;
  readonly versaoId?: string | undefined;
};

type Roteiro = ReadonlyArray<ItemDoRoteiro>;

type ContaDasFotos = Pick<ItemDoRoteiro, 'quantidadeDeFotos' | 'fotosDescartadas'>;

function somaDe(chave: keyof ContaDasFotos, uma: ContaDasFotos, outra: ContaDasFotos): ContaDasFotos {
  if (uma[chave] === undefined && outra[chave] === undefined) return {};
  return { [chave]: (uma[chave] ?? 0) + (outra[chave] ?? 0) };
}

function somaDasFotos(uma: ContaDasFotos, outra: ContaDasFotos): ContaDasFotos {
  return { ...somaDe('quantidadeDeFotos', uma, outra), ...somaDe('fotosDescartadas', uma, outra) };
}

export function fotosQueContam({ quantidadeDeFotos, fotosDescartadas = 0 }: ContaDasFotos): number | null {
  return quantidadeDeFotos === undefined ? null : Math.max(0, quantidadeDeFotos - fotosDescartadas);
}

function observacaoQueFica(antiga: ItemDoRoteiro, nova: ItemDoRoteiro): Partial<ItemDoRoteiro> {
  if (nova.observacao !== '' || nova.observacaoLimpa === true || antiga.observacao === '') return {};
  return { observacao: antiga.observacao };
}

function limpezaQueFica(antiga: ItemDoRoteiro, nova: ItemDoRoteiro): Partial<ItemDoRoteiro> {
  return nova.observacao === '' && antiga.observacaoLimpa === true ? { observacaoLimpa: true } : {};
}

function comARespostaNova(antiga: ItemDoRoteiro, nova: ItemDoRoteiro): ItemDoRoteiro {
  const medidas = nova.medidas ?? antiga.medidas;
  return {
    ...nova,
    ...limpezaQueFica(antiga, nova),
    ...observacaoQueFica(antiga, nova),
    ...(medidas === undefined ? {} : { medidas }),
    ...somaDasFotos(antiga, nova),
  };
}

function daMaisAntigaParaAMaisNova(uma: ItemDoRoteiro, outra: ItemDoRoteiro): number {
  if (!valeSobre(outra.doCelular, uma.doCelular)) return 1;
  return valeSobre(uma.doCelular, outra.doCelular) ? 0 : -1;
}

export function comUmaRespostaPorPergunta(roteiro: Roteiro): Roteiro {
  const porPergunta = new Map<string, ReadonlyArray<ItemDoRoteiro>>();
  for (const item of roteiro) {
    if (item.doCelular === undefined) continue;
    porPergunta.set(item.doCelular.itemId, [...(porPergunta.get(item.doCelular.itemId) ?? []), item]);
  }
  const respondidos = [...porPergunta.values()].map((respostas) =>
    respostas.toSorted(daMaisAntigaParaAMaisNova).reduce(comARespostaNova),
  );
  return [...roteiro.filter((item) => item.doCelular === undefined), ...respondidos];
}

function textoNaVersao(origem: OrigemNoCelular, versoes: ReadonlyArray<VersaoDoRoteiro>, versaoId: string | null) {
  const fixada = versaoId === null ? undefined : versoes.find((versao) => versao.versaoId === versaoId);
  const texto = fixada?.perguntas.get(origem.itemId) ?? '';
  return texto.trim() === '' ? textoDaPergunta(origem, versoes) : texto;
}

function textoDaPergunta(origem: OrigemNoCelular, versoes: ReadonlyArray<VersaoDoRoteiro>): string {
  const comTexto = versoes
    .filter(({ perguntas }) => (perguntas.get(origem.itemId) ?? '').trim() !== '')
    .toSorted((uma, outra) => outra.valeDesde - uma.valeDesde);
  const respondidaEm = Date.parse(origem.em);
  const versao = comTexto.find(({ valeDesde }) => valeDesde <= respondidaEm) ?? comTexto.at(-1);
  return versao?.perguntas.get(origem.itemId) ?? PERGUNTA_SEM_TEXTO;
}

export function comPerguntasEscritas(
  roteiro: Roteiro,
  versoes: ReadonlyArray<VersaoDoRoteiro>,
  versaoFixada: string | null = null,
): Roteiro {
  return roteiro.map((item) =>
    item.doCelular === undefined ? item : { ...item, item: textoNaVersao(item.doCelular, versoes, versaoFixada) },
  );
}

export function temRespostaDoCelular(roteiro: Roteiro): boolean {
  return roteiro.some((item) => item.doCelular !== undefined);
}

function esperaResposta({ doCelular, resposta, observacao }: ItemDoRoteiro): boolean {
  return doCelular === undefined && resposta === null && observacao.trim() === '';
}

export function roteiroAMostrar(roteiro: Roteiro): Roteiro {
  const respondidoNoCelular = roteiro.some(({ doCelular, resposta }) => doCelular !== undefined && resposta !== null);
  return respondidoNoCelular ? roteiro.filter((item) => !esperaResposta(item)) : roteiro;
}

function comOsDoisTextos(guardado: string, digitado: string): string {
  const linhas = guardado.split('\n').map((linha) => linha.trim());
  const novas = digitado.split('\n').filter((linha) => linha.trim() !== '' && !linhas.includes(linha.trim()));
  return [...(guardado.trim() === '' ? [] : [guardado]), ...novas].join('\n');
}

function comEdicaoDoEscritorio(guardado: ItemDoRoteiro, origem: OrigemNoCelular, enviado: Roteiro): ItemDoRoteiro {
  const editado = enviado.find(({ doCelular }) => doCelular?.itemId === origem.itemId);
  if (editado === undefined) return guardado;
  if (editado.doCelular?.em === origem.em)
    return { ...guardado, ...editado, ...somaDasFotos(guardado, {}), doCelular: origem };
  return { ...guardado, observacao: comOsDoisTextos(guardado.observacao, editado.observacao) };
}

export function roteiroSalvo(guardado: Roteiro, enviado: Roteiro): Roteiro {
  const doCelular = guardado.flatMap((item) =>
    item.doCelular === undefined ? [] : [comEdicaoDoEscritorio(item, item.doCelular, enviado)],
  );
  return [...enviado.filter((item) => item.doCelular === undefined), ...doCelular];
}

export function respostaDoItem(item: ItemDoRoteiro): RespostaDoItem | null {
  const { doCelular } = item;
  if (doCelular === undefined) return null;
  const semObservacao = item.observacao === '' && item.observacaoLimpa !== true;
  return {
    itemId: doCelular.itemId,
    situacao: item.resposta,
    medidas: item.medidas ?? null,
    observacao: semObservacao ? null : item.observacao,
    quantidadeDeFotos: fotosQueContam(item),
    em: doCelular.em,
    recebidoEm: doCelular.recebidoEm ?? null,
    origem: doCelular.origem ?? 'celular',
  };
}

function itemRespondidoNoComputador(resposta: RespostaNoComputador, em: string): ItemDoRoteiro {
  return {
    item: PERGUNTA_SEM_TEXTO,
    resposta: resposta.situacao,
    observacao: resposta.observacao.trim(),
    ...(resposta.observacao.trim() === '' ? { observacaoLimpa: true } : {}),
    medidas: resposta.medidas,
    doCelular: { itemId: resposta.itemId, fotoRef: null, em, origem: 'computador' },
  };
}

export function roteiroComRespostas(
  guardado: Roteiro,
  respostas: ReadonlyArray<RespostaNoComputador>,
  em: string,
): Roteiro {
  return comUmaRespostaPorPergunta([
    ...guardado,
    ...respostas.map((resposta) => itemRespondidoNoComputador(resposta, em)),
  ]);
}
