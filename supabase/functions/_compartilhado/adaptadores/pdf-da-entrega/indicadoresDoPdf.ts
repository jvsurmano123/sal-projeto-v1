import type { RGB } from 'pdf-lib';
import { corDoToken } from './coresDaEntrega.ts';
import {
  escreverTexto,
  estilo,
  garantirEspaco,
  LARGURA_UTIL,
  MARGEM,
  quebrarEmLinhas,
  traco,
  type Folha,
} from './folhaDoPdf.ts';

export type Indicador = { readonly rotulo: string; readonly valor: string; readonly nota: string; readonly cor?: RGB };

const ALTURA = 70;
const RESPIRO = 10;
const TAMANHO_DO_ROTULO = 9;
const TAMANHO_DO_VALOR = 17;
const ENTRELINHA = 12;

function escreverIndicador(folha: Folha, indicador: Indicador, caixa: { x: number; largura: number }): void {
  const x = caixa.x + RESPIRO;
  const largura = caixa.largura - 2 * RESPIRO;
  const muted = estilo('regular', TAMANHO_DO_ROTULO, corDoToken('--muted-foreground'));
  let y = folha.y() - RESPIRO - TAMANHO_DO_ROTULO;
  escreverTexto(folha, indicador.rotulo, { x, y, estilo: muted });
  y -= TAMANHO_DO_VALOR + RESPIRO / 2;
  escreverTexto(folha, indicador.valor, { x, y, estilo: estilo('negrito', TAMANHO_DO_VALOR) });
  const nota = indicador.cor === undefined ? muted : estilo('negrito', TAMANHO_DO_ROTULO, indicador.cor);
  for (const linha of quebrarEmLinhas(folha, indicador.nota, { estilo: nota, largura })) {
    y -= ENTRELINHA;
    escreverTexto(folha, linha, { x, y, estilo: nota });
  }
}

export function escreverIndicadores(folha: Folha, indicadores: ReadonlyArray<Indicador>): void {
  garantirEspaco(folha, ALTURA + RESPIRO);
  folha.descer(RESPIRO);
  traco(folha, { y: folha.y(), espessura: 2, cor: corDoToken('--primary') });
  const largura = LARGURA_UTIL / Math.max(1, indicadores.length);
  indicadores.forEach((indicador, indice) => {
    escreverIndicador(folha, indicador, { x: MARGEM + indice * largura, largura });
  });
  folha.descer(ALTURA);
  traco(folha, { y: folha.y(), espessura: 0.5, cor: corDoToken('--border') });
}
