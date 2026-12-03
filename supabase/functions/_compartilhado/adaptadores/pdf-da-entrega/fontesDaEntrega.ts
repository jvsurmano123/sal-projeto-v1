import fontkit from '@pdf-lib/fontkit';
import type { PDFDocument, PDFFont } from 'pdf-lib';

export type NomeDaFonte = 'regular' | 'negrito' | 'titulo';

export const ARQUIVOS_DAS_FONTES: Readonly<Record<NomeDaFonte, string>> = {
  regular: 'inter-latin-400.ttf',
  negrito: 'inter-latin-600.ttf',
  titulo: 'newsreader-latin-600.ttf',
};

const NOMES: ReadonlyArray<NomeDaFonte> = ['regular', 'negrito', 'titulo'];

let arquivosLidos: Promise<ReadonlyArray<Uint8Array>> | undefined;

function lerArquivos(): Promise<ReadonlyArray<Uint8Array>> {
  arquivosLidos ??= Promise.all(
    NOMES.map((nome) => Deno.readFile(new URL(`./fontes/${ARQUIVOS_DAS_FONTES[nome]}`, import.meta.url))),
  );
  return arquivosLidos;
}

export async function embutirFontes(documento: PDFDocument): Promise<Readonly<Record<NomeDaFonte, PDFFont>>> {
  documento.registerFontkit(fontkit);
  const arquivos = await lerArquivos();
  const [regular, negrito, titulo] = await Promise.all(
    arquivos.map((arquivo) => documento.embedFont(arquivo, { subset: true })),
  );
  if (regular === undefined || negrito === undefined || titulo === undefined) {
    throw new RangeError('fontes da entrega incompletas');
  }
  return { regular, negrito, titulo };
}
