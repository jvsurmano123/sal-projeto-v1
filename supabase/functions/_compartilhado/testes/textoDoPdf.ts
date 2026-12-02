import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream, type PDFObject, type PDFPage } from 'pdf-lib';

const TEXTO_EM_HEXADECIMAL = /<([0-9A-Fa-f]*)>\s*Tj/g;
const BASE_HEXADECIMAL = 16;
const DIGITOS_POR_BYTE = 2;

function fluxosDa(pagina: PDFPage): PDFRawStream[] {
  const conteudo: PDFObject | undefined = pagina.node.Contents();
  const itens = conteudo instanceof PDFArray ? conteudo.asArray() : conteudo === undefined ? [] : [conteudo];
  return itens.flatMap((item) => {
    const fluxo = pagina.doc.context.lookup(item);
    return fluxo instanceof PDFRawStream ? [fluxo] : [];
  });
}

function bytesDoHexadecimal(hexadecimal: string): Uint8Array {
  const pares = hexadecimal.match(/../g) ?? [];
  return Uint8Array.from(pares.map((par) => parseInt(par, BASE_HEXADECIMAL)));
}

function textosDoFluxo(fluxo: PDFRawStream): string[] {
  const operadores = new TextDecoder('latin1').decode(decodePDFRawStream(fluxo).decode());
  const leitor = new TextDecoder('windows-1252');
  return [...operadores.matchAll(TEXTO_EM_HEXADECIMAL)].map(([, hexadecimal = '']) =>
    leitor.decode(bytesDoHexadecimal(hexadecimal.length % DIGITOS_POR_BYTE === 0 ? hexadecimal : `${hexadecimal}0`)),
  );
}

export async function textosDasPaginas(pdf: Uint8Array): Promise<string[][]> {
  const documento = await PDFDocument.load(pdf);
  return documento.getPages().map((pagina) =>
    fluxosDa(pagina)
      .flatMap(textosDoFluxo)
      .map((texto) => texto.trim()),
  );
}
