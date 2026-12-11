import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  type PDFObject,
  type PDFPage,
} from 'pdf-lib';

type MapaDeGlifos = ReadonlyMap<string, string>;

const BASE_HEXADECIMAL = 16;
const DIGITOS_DO_GLIFO = 4;
const OPERADORES_DE_TEXTO = /\/(\S+)\s+[\d.]+\s+Tf|<([0-9A-Fa-f]*)>\s*Tj/g;
const BFCHAR = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
const BLOCO_BFCHAR = /beginbfchar([\s\S]*?)endbfchar/g;
const BLOCO_BFRANGE = /beginbfrange([\s\S]*?)endbfrange/g;
const BFRANGE = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g;

function textoDoFluxo(fluxo: PDFRawStream): string {
  return new TextDecoder('latin1').decode(decodePDFRawStream(fluxo).decode());
}

function unicodeDe(hexadecimal: string): string {
  const unidades = (hexadecimal.match(/.{4}/g) ?? []).map((unidade) => parseInt(unidade, BASE_HEXADECIMAL));
  return String.fromCharCode(...unidades);
}

function glifo(numero: number): string {
  return numero.toString(BASE_HEXADECIMAL).toUpperCase().padStart(DIGITOS_DO_GLIFO, '0');
}

type Alvo = { readonly destino: string | undefined; readonly lista: string | undefined };

type Intervalo = Alvo & { readonly primeiro: number; readonly ultimo: number };

function unicodeDoGlifo(intervalo: Intervalo, numero: number): string {
  const deslocamento = numero - intervalo.primeiro;
  if (intervalo.destino !== undefined) {
    return unicodeDe(glifo(parseInt(intervalo.destino, BASE_HEXADECIMAL) + deslocamento));
  }
  const lista = [...(intervalo.lista ?? '').matchAll(/<([0-9A-Fa-f]+)>/g)].map(([, destino = '']) => destino);
  return unicodeDe(lista[deslocamento] ?? '');
}

function intervalos(cmap: string, mapa: Map<string, string>): void {
  for (const [, bloco = ''] of cmap.matchAll(BLOCO_BFRANGE)) {
    for (const [, inicio = '', fim = '', destino, lista] of bloco.matchAll(BFRANGE)) {
      const intervalo = {
        primeiro: parseInt(inicio, BASE_HEXADECIMAL),
        ultimo: parseInt(fim, BASE_HEXADECIMAL),
        destino,
        lista,
      };
      for (let numero = intervalo.primeiro; numero <= intervalo.ultimo; numero += 1) {
        mapa.set(glifo(numero), unicodeDoGlifo(intervalo, numero));
      }
    }
  }
}

function mapaDoCmap(cmap: string): MapaDeGlifos {
  const mapa = new Map<string, string>();
  for (const [, bloco = ''] of cmap.matchAll(BLOCO_BFCHAR)) {
    for (const [, origem = '', destino = ''] of bloco.matchAll(BFCHAR))
      mapa.set(origem.toUpperCase(), unicodeDe(destino));
  }
  intervalos(cmap, mapa);
  return mapa;
}

function mapasDasFontes(pagina: PDFPage): ReadonlyMap<string, MapaDeGlifos> {
  const fontes = pagina.node.Resources()?.lookup(PDFName.of('Font'), PDFDict);
  const mapas = new Map<string, MapaDeGlifos>();
  for (const [nome, referencia] of fontes?.entries() ?? []) {
    const fonte = pagina.doc.context.lookup(referencia, PDFDict);
    const cmap = fonte.lookup(PDFName.of('ToUnicode'));
    if (cmap instanceof PDFRawStream) mapas.set(nome.decodeText(), mapaDoCmap(textoDoFluxo(cmap)));
  }
  return mapas;
}

function fluxosDa(pagina: PDFPage): PDFRawStream[] {
  const conteudo: PDFObject | undefined = pagina.node.Contents();
  const itens = conteudo instanceof PDFArray ? conteudo.asArray() : conteudo === undefined ? [] : [conteudo];
  return itens.flatMap((item) => {
    const fluxo = pagina.doc.context.lookup(item);
    return fluxo instanceof PDFRawStream ? [fluxo] : [];
  });
}

function textoDosGlifos(mapa: MapaDeGlifos, hexadecimal: string): string {
  const glifos = hexadecimal.toUpperCase().match(/.{4}/g) ?? [];
  return glifos
    .map((codigo) => mapa.get(codigo) ?? '')
    .join('')
    .trim();
}

function textoWinAnsi(hexadecimal: string): string {
  const bytes = new Uint8Array((hexadecimal.match(/.{2}/g) ?? []).map((par) => parseInt(par, BASE_HEXADECIMAL)));
  return new TextDecoder('windows-1252').decode(bytes).trim();
}

function textosDaPagina(pagina: PDFPage): string[] {
  const mapas = mapasDasFontes(pagina);
  let mapa: MapaDeGlifos | undefined;
  const textos: string[] = [];
  for (const operadores of fluxosDa(pagina).map(textoDoFluxo)) {
    for (const [, fonte, hexadecimal] of operadores.matchAll(OPERADORES_DE_TEXTO)) {
      if (fonte !== undefined) mapa = mapas.get(fonte);
      if (hexadecimal !== undefined) {
        textos.push(mapa === undefined ? textoWinAnsi(hexadecimal) : textoDosGlifos(mapa, hexadecimal));
      }
    }
  }
  return textos;
}

export async function textosDasPaginas(pdf: Uint8Array): Promise<string[][]> {
  const documento = await PDFDocument.load(pdf);
  return documento.getPages().map(textosDaPagina);
}
