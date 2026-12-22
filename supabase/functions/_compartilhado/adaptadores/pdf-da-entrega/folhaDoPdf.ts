import type { PDFDocument, PDFFont, PDFPage, RGB } from 'pdf-lib';
import { corDoToken } from './coresDaEntrega.ts';
import { embutirFontes, type FontesDaEntrega, type NomeDaFonte } from './fontesDaEntrega.ts';
import { APROXIMADO } from './formatos.ts';

export const LARGURA_DA_PAGINA = 595.28;
export const ALTURA_DA_PAGINA = 841.89;
export const MARGEM = 48;
export const LARGURA_UTIL = LARGURA_DA_PAGINA - 2 * MARGEM;
export const TOPO = ALTURA_DA_PAGINA - MARGEM;
export const LIMITE_DO_CONTEUDO = 104;

export type { NomeDaFonte } from './fontesDaEntrega.ts';

export type EstiloDoTexto = { readonly fonte: NomeDaFonte; readonly tamanho: number; readonly cor: RGB };

export type Folha = {
  readonly documento: PDFDocument;
  readonly fontes: Readonly<Record<NomeDaFonte, PDFFont>>;
  readonly medir: (fonte: NomeDaFonte, texto: string, tamanho: number) => number;
  readonly pagina: () => PDFPage;
  readonly y: () => number;
  readonly descer: (altura: number) => void;
  readonly irPara: (y: number) => void;
  readonly novaPagina: () => void;
  readonly usarPagina: (pagina: PDFPage) => void;
  readonly aoAbrirPagina: (cabecalho: (folha: Folha) => void) => void;
};

function criarFolha(documento: PDFDocument, { fontes, medir }: FontesDaEntrega): Folha {
  let pagina = documento.addPage([LARGURA_DA_PAGINA, ALTURA_DA_PAGINA]);
  let y = TOPO;
  let cabecalho: (folha: Folha) => void = () => undefined;
  const folha: Folha = {
    documento,
    fontes,
    medir: (fonte, texto, tamanho) => medir[fonte](texto, tamanho),
    pagina: () => pagina,
    y: () => y,
    descer: (altura) => {
      y -= altura;
    },
    irPara: (novo) => {
      y = novo;
    },
    novaPagina: () => {
      pagina = documento.addPage([LARGURA_DA_PAGINA, ALTURA_DA_PAGINA]);
      y = TOPO;
      cabecalho(folha);
    },
    usarPagina: (outra) => {
      pagina = outra;
    },
    aoAbrirPagina: (novo) => {
      cabecalho = novo;
    },
  };
  return folha;
}

export type PontoDoTexto = { readonly x: number; readonly y: number };

const LARGURA_DO_APROXIMADO = 0.62;
const ESPESSURA_DO_APROXIMADO = 7;
const ESCALA_DO_DESENHO = 100;
const CAMINHO_DO_APROXIMADO = 'M4,-38 C14,-48 24,-48 31,-38 S48,-28 58,-38 M4,-18 C14,-28 24,-28 31,-18 S48,-8 58,-18';
const SUBSTITUTO = '?';

export async function abrirFolha(documento: PDFDocument): Promise<Folha> {
  return criarFolha(documento, await embutirFontes(documento));
}

function larguraDoTrecho(folha: Folha, trecho: string, estiloDoTrecho: EstiloDoTexto): number {
  return folha.medir(
    estiloDoTrecho.fonte,
    textoSeguro(trecho, folha.fontes[estiloDoTrecho.fonte]),
    estiloDoTrecho.tamanho,
  );
}

export function garantirEspaco(folha: Folha, altura: number): void {
  if (folha.y() - altura < LIMITE_DO_CONTEUDO) folha.novaPagina();
}

function caracteresDa(fonte: PDFFont): ReadonlySet<number> {
  return new Set(fonte.getCharacterSet());
}

const conjuntos = new WeakMap<PDFFont, ReadonlySet<number>>();

function textoSeguro(texto: string, fonte: PDFFont): string {
  const conhecidos = conjuntos.get(fonte) ?? caracteresDa(fonte);
  conjuntos.set(fonte, conhecidos);
  return Array.from(texto.normalize('NFC'))
    .map((caractere) => (conhecidos.has(caractere.codePointAt(0) ?? 0) ? caractere : SUBSTITUTO))
    .join('');
}

export function larguraDoTexto(folha: Folha, texto: string, estiloDoTexto: EstiloDoTexto): number {
  return texto
    .split(APROXIMADO)
    .reduce(
      (total, trecho, indice) =>
        total +
        larguraDoTrecho(folha, trecho, estiloDoTexto) +
        (indice > 0 ? estiloDoTexto.tamanho * LARGURA_DO_APROXIMADO : 0),
      0,
    );
}

function desenharAproximado(folha: Folha, ponto: PontoDoTexto & { readonly estilo: EstiloDoTexto }): void {
  const escala = ponto.estilo.tamanho / ESCALA_DO_DESENHO;
  folha.pagina().drawSvgPath(CAMINHO_DO_APROXIMADO, {
    x: ponto.x,
    y: ponto.y,
    scale: escala,
    borderColor: ponto.estilo.cor,
    borderWidth: ESPESSURA_DO_APROXIMADO * escala,
  });
}

export function escreverTexto(folha: Folha, texto: string, ponto: PontoDoTexto & { readonly estilo: EstiloDoTexto }) {
  const { estilo } = ponto;
  const fonte = folha.fontes[estilo.fonte];
  let x = ponto.x;
  texto.split(APROXIMADO).forEach((trecho, indice) => {
    if (indice > 0) {
      desenharAproximado(folha, { x, y: ponto.y, estilo });
      x += estilo.tamanho * LARGURA_DO_APROXIMADO;
    }
    const seguro = textoSeguro(trecho, fonte);
    if (seguro === '') return;
    folha.pagina().drawText(seguro, { x, y: ponto.y, size: estilo.tamanho, font: fonte, color: estilo.cor });
    x += folha.medir(estilo.fonte, seguro, estilo.tamanho);
  });
}

export function escreverAlinhadoADireita(
  folha: Folha,
  texto: string,
  ponto: PontoDoTexto & { readonly estilo: EstiloDoTexto },
): void {
  escreverTexto(folha, texto, { ...ponto, x: ponto.x - larguraDoTexto(folha, texto, ponto.estilo) });
}

const LETRAS_DE_PALAVRA_LONGA = 20;

type MedidaDaLinha = { readonly estilo: EstiloDoTexto; readonly largura: number };

function partesQueCabem(folha: Folha, palavra: string, medida: MedidaDaLinha): ReadonlyArray<string> {
  const curta = palavra.length <= LETRAS_DE_PALAVRA_LONGA;
  if (curta || larguraDoTexto(folha, palavra, medida.estilo) <= medida.largura) return [palavra];
  const partes: string[] = [];
  let atual = '';
  for (const letra of palavra) {
    if (atual !== '' && larguraDoTexto(folha, atual + letra, medida.estilo) > medida.largura) {
      partes.push(atual);
      atual = letra;
    } else {
      atual += letra;
    }
  }
  return [...partes, atual];
}

export function quebrarEmLinhas(folha: Folha, texto: string, medida: MedidaDaLinha) {
  const linhas: string[] = [];
  let atual = '';
  const palavras = texto.split(/\s+/).filter((parte) => parte !== '');
  for (const palavra of palavras.flatMap((inteira) => partesQueCabem(folha, inteira, medida))) {
    const tentativa = atual === '' ? palavra : `${atual} ${palavra}`;
    if (atual !== '' && larguraDoTexto(folha, tentativa, medida.estilo) > medida.largura) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = tentativa;
    }
  }
  return atual === '' ? linhas : [...linhas, atual];
}

export function traco(folha: Folha, linha: { y: number; espessura: number; cor: RGB; x?: number; largura?: number }) {
  const inicio = linha.x ?? MARGEM;
  folha.pagina().drawLine({
    start: { x: inicio, y: linha.y },
    end: { x: inicio + (linha.largura ?? LARGURA_UTIL), y: linha.y },
    thickness: linha.espessura,
    color: linha.cor,
  });
}

export function estilo(fonte: NomeDaFonte, tamanho: number, cor = corDoToken('--foreground')): EstiloDoTexto {
  return { fonte, tamanho, cor };
}
