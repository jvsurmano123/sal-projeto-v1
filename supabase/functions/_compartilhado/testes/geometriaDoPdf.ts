import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  type PDFPage,
} from 'pdf-lib';

export type ImagemDesenhada = {
  readonly nome: string;
  readonly x: number;
  readonly y: number;
  readonly largura: number;
  readonly altura: number;
  readonly pixels: { readonly largura: number; readonly altura: number };
};

export type LinhaDesenhada = { readonly y: number; readonly tamanho: number };

export type PaginaDesenhada = {
  readonly imagens: ReadonlyArray<ImagemDesenhada>;
  readonly linhas: ReadonlyArray<LinhaDesenhada>;
};

const NUMERO = String.raw`(-?[\d.]+(?:e-?\d+)?)`;
const MATRIZ = `${NUMERO} ${NUMERO} ${NUMERO} ${NUMERO} ${NUMERO} ${NUMERO} cm`;
const IMAGEM = new RegExp(String.raw`q\s+((?:${MATRIZ}\s+)+)/(\S+) Do`, 'g');
const TEXTO = new RegExp(String.raw`/\S+ ${NUMERO} Tf[\s\S]*?${NUMERO} ${NUMERO} Tm`, 'g');

function operadoresDa(pagina: PDFPage): string {
  const conteudo = pagina.node.Contents();
  const itens = conteudo instanceof PDFArray ? conteudo.asArray() : [];
  return itens
    .map((item) => pagina.doc.context.lookup(item))
    .filter((fluxo) => fluxo instanceof PDFRawStream)
    .map((fluxo) => new TextDecoder('latin1').decode(decodePDFRawStream(fluxo).decode()))
    .join('\n');
}

function pixelsDa(pagina: PDFPage, nome: string): ImagemDesenhada['pixels'] {
  const imagens = pagina.node.Resources()?.lookup(PDFName.of('XObject'), PDFDict);
  const imagem = imagens?.lookup(PDFName.of(nome));
  if (!(imagem instanceof PDFRawStream)) throw new Error(`imagem ${nome} fora da página`);
  const lado = (chave: string) => imagem.dict.lookup(PDFName.of(chave), PDFNumber).asNumber();
  return { largura: lado('Width'), altura: lado('Height') };
}

function caixaDasMatrizes(texto: string) {
  const matrizes = [...texto.matchAll(new RegExp(MATRIZ, 'g'))].map(([, ...numeros]) => numeros.map(Number));
  return matrizes.reduce(
    (caixa, [largura = 1, , , altura = 1, x = 0, y = 0]) => ({
      x: caixa.x + x,
      y: caixa.y + y,
      largura: caixa.largura * largura,
      altura: caixa.altura * altura,
    }),
    { x: 0, y: 0, largura: 1, altura: 1 },
  );
}

function desenhosDa(pagina: PDFPage): PaginaDesenhada {
  const operadores = operadoresDa(pagina);
  return {
    imagens: [...operadores.matchAll(IMAGEM)].map((achado) => {
      const nome = achado.at(-1) ?? '';
      return { nome, ...caixaDasMatrizes(achado[1] ?? ''), pixels: pixelsDa(pagina, nome) };
    }),
    linhas: [...operadores.matchAll(TEXTO)].map(([, tamanho, , y]) => ({ y: Number(y), tamanho: Number(tamanho) })),
  };
}

export async function paginasDesenhadas(pdf: Uint8Array): Promise<ReadonlyArray<PaginaDesenhada>> {
  const documento = await PDFDocument.load(pdf);
  return documento.getPages().map(desenhosDa);
}
