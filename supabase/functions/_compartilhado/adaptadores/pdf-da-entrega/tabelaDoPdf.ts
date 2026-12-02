import type { RGB } from 'pdf-lib';
import { corDoToken } from './coresDaEntrega.ts';
import {
  escreverAlinhadoADireita,
  escreverTexto,
  estilo,
  garantirEspaco,
  LIMITE_DO_CONTEUDO,
  MARGEM,
  quebrarEmLinhas,
  traco,
  type EstiloDoTexto,
  type Folha,
} from './folhaDoPdf.ts';
import { desenharIcone, LARGURA_DO_ICONE, type Icone } from './iconesDaEntrega.ts';

export type Coluna = {
  readonly titulo: string;
  readonly largura: number;
  readonly alinhamento: 'esquerda' | 'direita';
};

export type Celula = {
  readonly texto: string;
  readonly fonte?: EstiloDoTexto['fonte'];
  readonly cor?: RGB;
  readonly icone?: Icone;
};

export type LinhaDaTabela = { readonly celulas: ReadonlyArray<Celula>; readonly tipo: 'comum' | 'total' };

const TAMANHO = 9.5;
const ENTRELINHA = 12;
const RESPIRO = 6;
const FOLGA = 4;

type Desenho = { readonly folha: Folha; readonly colunas: ReadonlyArray<Coluna> };

function inicioDa(colunas: ReadonlyArray<Coluna>, indice: number): number {
  return MARGEM + colunas.slice(0, indice).reduce((soma, coluna) => soma + coluna.largura, 0);
}

function estiloDaCelula(celula: Celula, linha: LinhaDaTabela): EstiloDoTexto {
  const fonte = celula.fonte ?? (linha.tipo === 'total' ? 'negrito' : 'regular');
  return estilo(fonte, TAMANHO, celula.cor ?? corDoToken('--foreground'));
}

function linhasDaCelula({ folha, colunas }: Desenho, celula: Celula, indice: number): ReadonlyArray<string> {
  const coluna = colunas[indice];
  if (coluna === undefined) return [];
  const largura = coluna.largura - 2 * FOLGA - (celula.icone === undefined ? 0 : LARGURA_DO_ICONE * TAMANHO);
  return quebrarEmLinhas(folha, celula.texto, { estilo: estilo('regular', TAMANHO), largura });
}

function escreverCelula(desenho: Desenho, celula: Celula, posicao: { indice: number; linha: LinhaDaTabela }) {
  const { folha, colunas } = desenho;
  const coluna = colunas[posicao.indice];
  if (coluna === undefined) return;
  const estiloDoTexto = estiloDaCelula(celula, posicao.linha);
  const inicio = inicioDa(colunas, posicao.indice);
  const linhas = linhasDaCelula(desenho, celula, posicao.indice);
  linhas.forEach((texto, numero) => {
    const y = folha.y() - RESPIRO - TAMANHO - numero * ENTRELINHA;
    if (coluna.alinhamento === 'direita') {
      escreverAlinhadoADireita(folha, texto, { x: inicio + coluna.largura - FOLGA, y, estilo: estiloDoTexto });
      return;
    }
    const x = posicao.indice === 0 ? inicio : inicio + FOLGA;
    const recuo = numero === 0 && celula.icone !== undefined ? desenharIcone(folha, celula.icone, { x, y }) : 0;
    escreverTexto(folha, texto, { x: x + recuo, y, estilo: estiloDoTexto });
  });
}

function alturaDaLinha(desenho: Desenho, linha: LinhaDaTabela): number {
  const linhas = linha.celulas.map((celula, indice) => linhasDaCelula(desenho, celula, indice).length);
  return Math.max(1, ...linhas) * ENTRELINHA + 2 * RESPIRO;
}

function escreverCabecalho(desenho: Desenho): void {
  const { folha, colunas } = desenho;
  const titulos: LinhaDaTabela = {
    tipo: 'total',
    celulas: colunas.map(({ titulo }) => ({ texto: titulo, fonte: 'negrito' })),
  };
  const altura = alturaDaLinha(desenho, titulos);
  titulos.celulas.forEach((celula, indice) => {
    escreverCelula(desenho, celula, { indice, linha: titulos });
  });
  folha.descer(altura);
  traco(folha, { y: folha.y(), espessura: 1, cor: corDoToken('--foreground') });
}

function escreverLinha(desenho: Desenho, linha: LinhaDaTabela): void {
  const { folha } = desenho;
  const altura = alturaDaLinha(desenho, linha);
  if (linha.tipo === 'total') traco(folha, { y: folha.y(), espessura: 1, cor: corDoToken('--foreground') });
  linha.celulas.forEach((celula, indice) => {
    escreverCelula(desenho, celula, { indice, linha });
  });
  folha.descer(altura);
  const cor = linha.tipo === 'total' ? corDoToken('--foreground') : corDoToken('--border');
  traco(folha, { y: folha.y(), espessura: linha.tipo === 'total' ? 1 : 0.5, cor });
}

export function desenharTabela(folha: Folha, colunas: ReadonlyArray<Coluna>, linhas: ReadonlyArray<LinhaDaTabela>) {
  const desenho = { folha, colunas };
  const alturaDoCabecalho = 2 * ENTRELINHA + 2 * RESPIRO;
  garantirEspaco(folha, alturaDoCabecalho + ENTRELINHA * 2);
  escreverCabecalho(desenho);
  linhas.forEach((linha) => {
    const altura = alturaDaLinha(desenho, linha);
    if (folha.y() - altura < LIMITE_DO_CONTEUDO) {
      folha.novaPagina();
      escreverCabecalho(desenho);
    }
    escreverLinha(desenho, linha);
  });
  folha.descer(RESPIRO);
}
