export type DimensaoDaFoto = { readonly largura: number; readonly altura: number };

const MARCADOR = 0xff;
const INICIO_DA_IMAGEM = 0xd8;
const FIM_DA_IMAGEM = 0xd9;
const INICIO_DOS_PONTOS = 0xda;
const PRIMEIRO_QUADRO_ACEITO = 0xc0;
const ULTIMO_QUADRO_ACEITO = 0xc2;
const BASE_DO_BYTE = 256;
const BYTES_DO_MARCADOR = 2;
const POSICAO_DA_ALTURA = 5;
const POSICAO_DA_LARGURA = 7;

function parDeBytes(jpeg: Uint8Array, posicao: number): number {
  return (jpeg[posicao] ?? 0) * BASE_DO_BYTE + (jpeg[posicao + 1] ?? 0);
}

function temMarcador(jpeg: Uint8Array, posicao: number, marcador: number): boolean {
  return jpeg[posicao] === MARCADOR && jpeg[posicao + 1] === marcador;
}

function dimensaoDoQuadro(jpeg: Uint8Array, inicio: number): DimensaoDaFoto | null {
  const altura = parDeBytes(jpeg, inicio + POSICAO_DA_ALTURA);
  const largura = parDeBytes(jpeg, inicio + POSICAO_DA_LARGURA);
  return altura > 0 && largura > 0 ? { largura, altura } : null;
}

function ehQuadro(marcador: number): boolean {
  return marcador >= PRIMEIRO_QUADRO_ACEITO && marcador <= ULTIMO_QUADRO_ACEITO;
}

function tamanhoDoTrecho(jpeg: Uint8Array, posicao: number, marcador: number): number {
  if (marcador === MARCADOR) return 1;
  return BYTES_DO_MARCADOR + Math.max(BYTES_DO_MARCADOR, parDeBytes(jpeg, posicao + BYTES_DO_MARCADOR));
}

export function dimensaoDoJpeg(jpeg: Uint8Array): DimensaoDaFoto | null {
  const inteiro =
    temMarcador(jpeg, 0, INICIO_DA_IMAGEM) && temMarcador(jpeg, jpeg.length - BYTES_DO_MARCADOR, FIM_DA_IMAGEM);
  if (!inteiro) return null;
  let posicao = BYTES_DO_MARCADOR;
  while (posicao < jpeg.length && jpeg[posicao] === MARCADOR) {
    const marcador = jpeg[posicao + 1] ?? INICIO_DOS_PONTOS;
    if (ehQuadro(marcador)) return dimensaoDoQuadro(jpeg, posicao);
    if (marcador === INICIO_DOS_PONTOS) return null;
    posicao += tamanhoDoTrecho(jpeg, posicao, marcador);
  }
  return null;
}
