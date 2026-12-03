import fontkit from '@pdf-lib/fontkit';
import type { PDFDocument, PDFFont } from 'pdf-lib';

export type NomeDaFonte = 'regular' | 'negrito' | 'titulo';

export const ARQUIVOS_DAS_FONTES: Readonly<Record<NomeDaFonte, string>> = {
  regular: 'inter-latin-400.ttf',
  negrito: 'inter-latin-600.ttf',
  titulo: 'newsreader-latin-600.ttf',
};

const NOMES: ReadonlyArray<NomeDaFonte> = ['regular', 'negrito', 'titulo'];

export type MedidorDeTexto = (texto: string, tamanho: number) => number;

export type FontesDaEntrega = {
  readonly fontes: Readonly<Record<NomeDaFonte, PDFFont>>;
  readonly medir: Readonly<Record<NomeDaFonte, MedidorDeTexto>>;
};

let arquivosLidos: Promise<ReadonlyArray<Uint8Array>> | undefined;

function lerArquivos(): Promise<ReadonlyArray<Uint8Array>> {
  arquivosLidos ??= Promise.all(
    NOMES.map((nome) => Deno.readFile(new URL(`./fontes/${ARQUIVOS_DAS_FONTES[nome]}`, import.meta.url))),
  );
  return arquivosLidos;
}

function criarMedidor(arquivo: Uint8Array): MedidorDeTexto {
  const fonte = fontkit.create(arquivo);
  const avancos = new Map<number, number>();
  return (texto, tamanho) => {
    let total = 0;
    for (const caractere of texto) {
      const codigo = caractere.codePointAt(0) ?? 0;
      const guardado = avancos.get(codigo);
      const avanco = guardado === undefined ? fonte.glyphForCodePoint(codigo).advanceWidth : guardado;
      if (guardado === undefined) avancos.set(codigo, avanco);
      total += avanco;
    }
    return (total / fonte.unitsPerEm) * tamanho;
  };
}

export async function embutirFontes(documento: PDFDocument): Promise<FontesDaEntrega> {
  documento.registerFontkit(fontkit);
  const arquivos = await lerArquivos();
  const [regular, negrito, titulo] = await Promise.all(
    arquivos.map((arquivo) => documento.embedFont(arquivo, { subset: true })),
  );
  if (regular === undefined || negrito === undefined || titulo === undefined) {
    throw new RangeError('fontes da entrega incompletas');
  }
  const [regularMedida, negritoMedida, tituloMedida] = arquivos.map((arquivo) => criarMedidor(arquivo));
  if (regularMedida === undefined || negritoMedida === undefined || tituloMedida === undefined) {
    throw new RangeError('medidas das fontes da entrega incompletas');
  }
  return {
    fontes: { regular, negrito, titulo },
    medir: { regular: regularMedida, negrito: negritoMedida, titulo: tituloMedida },
  };
}
