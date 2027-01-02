import type { FotoNoPdf } from '@central/aplicacao';
import { FOTOS_POR_LINHA_NO_RELATORIO } from '@central/dominio';
import type { PDFImage } from 'pdf-lib';
import { garantirEspaco, LARGURA_UTIL, MARGEM, type Folha } from './folhaDoPdf.ts';

const VAO_ENTRE_FOTOS = 12;
const ALTURA_MAXIMA_DA_FOTO = 300;
const LARGURA_DA_FOTO =
  (LARGURA_UTIL - VAO_ENTRE_FOTOS * (FOTOS_POR_LINHA_NO_RELATORIO - 1)) / FOTOS_POR_LINHA_NO_RELATORIO;

export type ImagensDoPdf = ReadonlyMap<string, PDFImage>;

type FotoNaLinha = { readonly imagem: PDFImage; readonly largura: number; readonly altura: number };

export async function embutirFotos(folha: Folha, fotos: ReadonlyArray<FotoNoPdf>): Promise<ImagensDoPdf> {
  const imagens = new Map<string, PDFImage>();
  for (const { id, jpeg } of fotos) imagens.set(id, await folha.documento.embedJpg(jpeg));
  return imagens;
}

function naLinha(imagem: PDFImage): FotoNaLinha {
  const escala = Math.min(LARGURA_DA_FOTO / imagem.width, ALTURA_MAXIMA_DA_FOTO / imagem.height);
  return { imagem, largura: imagem.width * escala, altura: imagem.height * escala };
}

function linhasDeFotos(imagens: ReadonlyArray<PDFImage>): ReadonlyArray<ReadonlyArray<FotoNaLinha>> {
  const fotos = imagens.map(naLinha);
  const quantas = Math.ceil(fotos.length / FOTOS_POR_LINHA_NO_RELATORIO);
  return Array.from({ length: quantas }, (_, linha) =>
    fotos.slice(linha * FOTOS_POR_LINHA_NO_RELATORIO, (linha + 1) * FOTOS_POR_LINHA_NO_RELATORIO),
  );
}

function alturaComVao(linha: ReadonlyArray<FotoNaLinha>): number {
  return VAO_ENTRE_FOTOS + Math.max(0, ...linha.map(({ altura }) => altura));
}

export function alturaDaPrimeiraLinhaDeFotos(imagens: ReadonlyArray<PDFImage>): number {
  const [primeira] = linhasDeFotos(imagens);
  return primeira === undefined ? 0 : alturaComVao(primeira);
}

export function desenharFotos(folha: Folha, imagens: ReadonlyArray<PDFImage>): void {
  for (const linha of linhasDeFotos(imagens)) {
    const altura = alturaComVao(linha);
    garantirEspaco(folha, altura);
    const topo = folha.y() - VAO_ENTRE_FOTOS;
    linha.forEach((foto, coluna) => {
      const x = MARGEM + coluna * (LARGURA_DA_FOTO + VAO_ENTRE_FOTOS);
      folha.pagina().drawImage(foto.imagem, { x, y: topo - foto.altura, width: foto.largura, height: foto.altura });
    });
    folha.descer(altura);
  }
}
