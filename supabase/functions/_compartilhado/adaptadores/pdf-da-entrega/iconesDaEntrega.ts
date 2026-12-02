import type { RGB } from 'pdf-lib';
import type { Folha, PontoDoTexto } from './folhaDoPdf.ts';

export type Icone = { readonly forma: 'certo' | 'atencao' | 'acima'; readonly cor: RGB; readonly tamanho: number };

export const LARGURA_DO_ICONE = 1.1;

const ESCALA_DO_DESENHO = 100;
const ESPESSURA = 12;

const CAMINHOS: Readonly<Record<Icone['forma'], string>> = {
  certo: 'M6,-38 L28,-14 L70,-62',
  atencao: 'M4,0 L76,0 L40,-66 Z',
  acima: 'M10,-64 L64,-10 M64,-64 L10,-10',
};

export function desenharIcone(folha: Folha, icone: Icone, ponto: PontoDoTexto): number {
  const escala = icone.tamanho / ESCALA_DO_DESENHO;
  const preenchido = icone.forma === 'atencao';
  folha.pagina().drawSvgPath(CAMINHOS[icone.forma], {
    x: ponto.x,
    y: ponto.y,
    scale: escala,
    ...(preenchido ? { color: icone.cor } : { borderColor: icone.cor, borderWidth: ESPESSURA * escala }),
  });
  return icone.tamanho * LARGURA_DO_ICONE;
}
