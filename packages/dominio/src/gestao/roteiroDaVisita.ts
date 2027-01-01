export const RESPOSTAS_DO_ROTEIRO = ['ok', 'atencao', 'problema'] as const;
export const PERGUNTA_SEM_TEXTO = 'Pergunta sem texto no roteiro publicado';

export type OrigemNoCelular = {
  readonly itemId: string;
  readonly fotoRef: string | null;
  readonly em: string;
};

export type ItemDoRoteiro = {
  readonly item: string;
  readonly resposta: (typeof RESPOSTAS_DO_ROTEIRO)[number] | null;
  readonly observacao: string;
  readonly doCelular?: OrigemNoCelular | undefined;
};

export type VersaoDoRoteiro = {
  readonly valeDesde: number;
  readonly perguntas: ReadonlyMap<string, string>;
};

type Roteiro = ReadonlyArray<ItemDoRoteiro>;

function maisRecente(anterior: ItemDoRoteiro, chegou: ItemDoRoteiro): ItemDoRoteiro {
  const chegouDepois = Date.parse(chegou.doCelular?.em ?? '') >= Date.parse(anterior.doCelular?.em ?? '');
  const [antiga, nova] = chegouDepois ? [anterior, chegou] : [chegou, anterior];
  return nova.observacao === '' ? { ...nova, observacao: antiga.observacao } : nova;
}

export function comUmaRespostaPorPergunta(roteiro: Roteiro): Roteiro {
  const doCelular = new Map<string, ItemDoRoteiro>();
  for (const item of roteiro) {
    if (item.doCelular === undefined) continue;
    const anterior = doCelular.get(item.doCelular.itemId);
    doCelular.set(item.doCelular.itemId, anterior === undefined ? item : maisRecente(anterior, item));
  }
  return [...roteiro.filter((item) => item.doCelular === undefined), ...doCelular.values()];
}

function textoDaPergunta(origem: OrigemNoCelular, versoes: ReadonlyArray<VersaoDoRoteiro>): string {
  const comTexto = versoes
    .filter(({ perguntas }) => (perguntas.get(origem.itemId) ?? '').trim() !== '')
    .toSorted((uma, outra) => outra.valeDesde - uma.valeDesde);
  const respondidaEm = Date.parse(origem.em);
  const versao = comTexto.find(({ valeDesde }) => valeDesde <= respondidaEm) ?? comTexto.at(-1);
  return versao?.perguntas.get(origem.itemId) ?? PERGUNTA_SEM_TEXTO;
}

export function comPerguntasEscritas(roteiro: Roteiro, versoes: ReadonlyArray<VersaoDoRoteiro>): Roteiro {
  return roteiro.map((item) =>
    item.doCelular === undefined ? item : { ...item, item: textoDaPergunta(item.doCelular, versoes) },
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
  if (editado.doCelular?.em === origem.em) return { ...editado, doCelular: origem };
  return { ...guardado, observacao: comOsDoisTextos(guardado.observacao, editado.observacao) };
}

export function roteiroSalvo(guardado: Roteiro, enviado: Roteiro): Roteiro {
  const doCelular = guardado.flatMap((item) =>
    item.doCelular === undefined ? [] : [comEdicaoDoEscritorio(item, item.doCelular, enviado)],
  );
  return [...enviado.filter((item) => item.doCelular === undefined), ...doCelular];
}
