import type { PerguntaEmEdicao, RoteiroEmEdicao, SecaoEmEdicao } from './roteiroEmEdicao.ts';

export type Passo = 'subir' | 'descer';

type LugarDaPergunta = { readonly secao: number; readonly posicao: number };

function inserir<T>(lista: ReadonlyArray<T>, posicao: number, novo: T): ReadonlyArray<T> {
  return [...lista.slice(0, posicao), novo, ...lista.slice(posicao)];
}

function lugarDa({ secoes }: RoteiroEmEdicao, id: string): LugarDaPergunta | null {
  const secao = secoes.findIndex(({ perguntas }) => perguntas.some((pergunta) => pergunta.id === id));
  const posicao = secoes[secao]?.perguntas.findIndex((pergunta) => pergunta.id === id);
  return posicao === undefined ? null : { secao, posicao };
}

function levarPergunta(roteiro: RoteiroEmEdicao, pergunta: PerguntaEmEdicao, lugar: LugarDaPergunta): RoteiroEmEdicao {
  const secoes = roteiro.secoes.map((secao, indice): SecaoEmEdicao => {
    const demais = secao.perguntas.filter(({ id }) => id !== pergunta.id);
    return { ...secao, perguntas: indice === lugar.secao ? inserir(demais, lugar.posicao, pergunta) : demais };
  });
  return { ...roteiro, secoes };
}

function lugarVizinho(roteiro: RoteiroEmEdicao, atual: LugarDaPergunta, passo: Passo): LugarDaPergunta | null {
  const { secao, posicao } = atual;
  const ultima = (roteiro.secoes[secao]?.perguntas.length ?? 0) - 1;
  if (passo === 'subir') {
    if (posicao > 0) return { secao, posicao: posicao - 1 };
    const anterior = roteiro.secoes[secao - 1];
    return anterior === undefined ? null : { secao: secao - 1, posicao: anterior.perguntas.length };
  }
  if (posicao < ultima) return { secao, posicao: posicao + 1 };
  return secao + 1 < roteiro.secoes.length ? { secao: secao + 1, posicao: 0 } : null;
}

export function moverPergunta(roteiro: RoteiroEmEdicao, id: string, passo: Passo): RoteiroEmEdicao {
  const atual = lugarDa(roteiro, id);
  const pergunta = atual === null ? undefined : roteiro.secoes[atual.secao]?.perguntas[atual.posicao];
  const novo = atual === null ? null : lugarVizinho(roteiro, atual, passo);
  return pergunta === undefined || novo === null ? roteiro : levarPergunta(roteiro, pergunta, novo);
}

export function moverSecao(roteiro: RoteiroEmEdicao, id: string, passo: Passo): RoteiroEmEdicao {
  const posicao = roteiro.secoes.findIndex((secao) => secao.id === id);
  const vizinha = roteiro.secoes[passo === 'subir' ? posicao - 1 : posicao + 1];
  return vizinha === undefined ? roteiro : soltarSecao(roteiro, id, vizinha.id);
}

export function soltarSecao(roteiro: RoteiroEmEdicao, id: string, sobreId: string): RoteiroEmEdicao {
  const secao = roteiro.secoes.find((candidata) => candidata.id === id);
  const destino = roteiro.secoes.findIndex((candidata) => candidata.id === sobreId);
  if (secao === undefined || destino === -1) return roteiro;
  const demais = roteiro.secoes.filter((candidata) => candidata.id !== id);
  return { ...roteiro, secoes: inserir(demais, destino, secao) };
}

export function soltarPergunta(roteiro: RoteiroEmEdicao, id: string, sobreId: string): RoteiroEmEdicao {
  const atual = lugarDa(roteiro, id);
  const pergunta = atual === null ? undefined : roteiro.secoes[atual.secao]?.perguntas[atual.posicao];
  if (pergunta === undefined || id === sobreId) return roteiro;
  const secao = roteiro.secoes.findIndex((candidata) => candidata.id === sobreId);
  const destino = secao === -1 ? lugarDa(roteiro, sobreId) : { secao, posicao: Number.MAX_SAFE_INTEGER };
  return destino === null ? roteiro : levarPergunta(roteiro, pergunta, destino);
}

export function podeMover(roteiro: RoteiroEmEdicao, id: string, passo: Passo): boolean {
  return moverPergunta(roteiro, id, passo) !== roteiro || moverSecao(roteiro, id, passo) !== roteiro;
}

function nomeOu(texto: string, reserva: string): string {
  return texto.trim() === '' ? reserva : texto.trim();
}

export function nomeDaSecao({ titulo }: SecaoEmEdicao): string {
  return nomeOu(titulo, 'Seção sem nome');
}

export function nomeDaPergunta({ pergunta }: PerguntaEmEdicao): string {
  return nomeOu(pergunta, 'Pergunta sem texto');
}

export function ondeFicou(roteiro: RoteiroEmEdicao, id: string): string {
  const indice = roteiro.secoes.findIndex((secao) => secao.id === id);
  const movida = roteiro.secoes[indice];
  if (movida !== undefined) {
    return `${nomeDaSecao(movida)}: seção ${String(indice + 1)} de ${String(roteiro.secoes.length)}.`;
  }
  const lugar = lugarDa(roteiro, id);
  const secao = lugar === null ? undefined : roteiro.secoes[lugar.secao];
  const pergunta = lugar === null ? undefined : secao?.perguntas[lugar.posicao];
  if (lugar === null || secao === undefined || pergunta === undefined) return '';
  const total = String(secao.perguntas.length);
  return `${nomeDaPergunta(pergunta)}: ${String(lugar.posicao + 1)} de ${total} em ${nomeDaSecao(secao)}.`;
}
