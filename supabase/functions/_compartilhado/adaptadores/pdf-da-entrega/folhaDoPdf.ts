import { StandardFonts, type PDFDocument, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import { corDoToken } from './coresDaEntrega.ts';
import { APROXIMADO } from './formatos.ts';

export const LARGURA_DA_PAGINA = 595.28;
export const ALTURA_DA_PAGINA = 841.89;
export const MARGEM = 48;
export const LARGURA_UTIL = LARGURA_DA_PAGINA - 2 * MARGEM;
export const TOPO = ALTURA_DA_PAGINA - MARGEM;
export const LIMITE_DO_CONTEUDO = 104;

export type NomeDaFonte = 'regular' | 'negrito' | 'titulo';

export type EstiloDoTexto = { readonly fonte: NomeDaFonte; readonly tamanho: number; readonly cor: RGB };

export type Folha = {
  readonly documento: PDFDocument;
  readonly fontes: Readonly<Record<NomeDaFonte, PDFFont>>;
  readonly pagina: () => PDFPage;
  readonly y: () => number;
  readonly descer: (altura: number) => void;
  readonly irPara: (y: number) => void;
  readonly novaPagina: () => void;
  readonly usarPagina: (pagina: PDFPage) => void;
  readonly aoAbrirPagina: (cabecalho: (folha: Folha) => void) => void;
};

type Fontes = Folha['fontes'];

function criarFolha(documento: PDFDocument, fontes: Fontes): Folha {
  let pagina = documento.addPage([LARGURA_DA_PAGINA, ALTURA_DA_PAGINA]);
  let y = TOPO;
  let cabecalho: (folha: Folha) => void = () => undefined;
  const folha: Folha = {
    documento,
    fontes,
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
  const [regular, negrito, titulo] = await Promise.all([
    documento.embedFont(StandardFonts.Helvetica),
    documento.embedFont(StandardFonts.HelveticaBold),
    documento.embedFont(StandardFonts.TimesRomanBold),
  ]);
  return criarFolha(documento, { regular, negrito, titulo });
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

export function larguraDoTexto(folha: Folha, texto: string, estilo: EstiloDoTexto): number {
  const fonte = folha.fontes[estilo.fonte];
  return texto
    .split(APROXIMADO)
    .reduce(
      (total, trecho, indice) =>
        total +
        fonte.widthOfTextAtSize(textoSeguro(trecho, fonte), estilo.tamanho) +
        (indice > 0 ? estilo.tamanho * LARGURA_DO_APROXIMADO : 0),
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
    x += fonte.widthOfTextAtSize(seguro, estilo.tamanho);
  });
}

export function escreverAlinhadoADireita(
  folha: Folha,
  texto: string,
  ponto: PontoDoTexto & { readonly estilo: EstiloDoTexto },
): void {
  escreverTexto(folha, texto, { ...ponto, x: ponto.x - larguraDoTexto(folha, texto, ponto.estilo) });
}

export function quebrarEmLinhas(folha: Folha, texto: string, medida: { estilo: EstiloDoTexto; largura: number }) {
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/).filter((parte) => parte !== '')) {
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
