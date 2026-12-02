import { corDoToken } from './coresDaEntrega.ts';
import {
  escreverAlinhadoADireita,
  escreverTexto,
  estilo,
  garantirEspaco,
  LARGURA_DA_PAGINA,
  LARGURA_UTIL,
  MARGEM,
  quebrarEmLinhas,
  TOPO,
  traco,
  type EstiloDoTexto,
  type Folha,
} from './folhaDoPdf.ts';

const TAMANHO_DO_TITULO = 24;
const TAMANHO_DO_CORPO = 10.5;
const TAMANHO_DO_SOBRETITULO = 9;
const ENTRELINHA_DO_CORPO = 15;
const RESPIRO_DA_CAIXA = 14;
const FAIXA_DA_CAIXA = 3;

export function pular(folha: Folha, altura: number): void {
  folha.descer(altura);
}

export function escreverTituloDaPagina(folha: Folha, titulo: string): void {
  garantirEspaco(folha, TAMANHO_DO_TITULO * 2);
  folha.descer(TAMANHO_DO_TITULO);
  escreverTexto(folha, titulo, { x: MARGEM, y: folha.y(), estilo: estilo('titulo', TAMANHO_DO_TITULO) });
  folha.descer(TAMANHO_DO_TITULO / 2);
}

export function escreverSobretitulo(folha: Folha, texto: string): void {
  garantirEspaco(folha, TAMANHO_DO_SOBRETITULO * 4);
  folha.descer(TAMANHO_DO_SOBRETITULO + TAMANHO_DO_SOBRETITULO / 2);
  const cor = corDoToken('--muted-foreground');
  escreverTexto(folha, texto.toUpperCase(), {
    x: MARGEM,
    y: folha.y(),
    estilo: estilo('negrito', TAMANHO_DO_SOBRETITULO, cor),
  });
  folha.descer(TAMANHO_DO_SOBRETITULO / 2);
}

export function escreverParagrafo(folha: Folha, texto: string, estiloDoTexto?: EstiloDoTexto): void {
  const escolhido = estiloDoTexto ?? estilo('regular', TAMANHO_DO_CORPO, corDoToken('--muted-foreground'));
  const entrelinha = escolhido.tamanho * (ENTRELINHA_DO_CORPO / TAMANHO_DO_CORPO);
  for (const linha of quebrarEmLinhas(folha, texto, { estilo: escolhido, largura: LARGURA_UTIL })) {
    garantirEspaco(folha, entrelinha);
    folha.descer(entrelinha);
    escreverTexto(folha, linha, { x: MARGEM, y: folha.y() + (entrelinha - escolhido.tamanho) / 2, estilo: escolhido });
  }
}

export function escreverCaixaDeTexto(folha: Folha, caixa: { titulo: string; texto: string }): void {
  const corpo = estilo('regular', TAMANHO_DO_CORPO);
  const largura = LARGURA_UTIL - 2 * RESPIRO_DA_CAIXA;
  const linhas = quebrarEmLinhas(folha, caixa.texto, { estilo: corpo, largura });
  const altura = 2 * RESPIRO_DA_CAIXA + TAMANHO_DO_SOBRETITULO * 2 + linhas.length * ENTRELINHA_DO_CORPO;
  garantirEspaco(folha, altura);
  const base = folha.y() - altura;
  folha
    .pagina()
    .drawRectangle({ x: MARGEM, y: base, width: LARGURA_UTIL, height: altura, color: corDoToken('--secondary') });
  folha
    .pagina()
    .drawRectangle({ x: MARGEM, y: base, width: FAIXA_DA_CAIXA, height: altura, color: corDoToken('--primary') });
  const cor = corDoToken('--muted-foreground');
  const x = MARGEM + RESPIRO_DA_CAIXA;
  let y = folha.y() - RESPIRO_DA_CAIXA - TAMANHO_DO_SOBRETITULO;
  escreverTexto(folha, caixa.titulo.toUpperCase(), { x, y, estilo: estilo('negrito', TAMANHO_DO_SOBRETITULO, cor) });
  y -= TAMANHO_DO_SOBRETITULO;
  for (const linha of linhas) {
    y -= ENTRELINHA_DO_CORPO;
    escreverTexto(folha, linha, { x, y: y + (ENTRELINHA_DO_CORPO - TAMANHO_DO_CORPO), estilo: corpo });
  }
  folha.irPara(base);
}

export function escreverCabecalhoDoConteudo(folha: Folha, textos: { esquerda: string; direita: string }): void {
  const tamanho = TAMANHO_DO_SOBRETITULO;
  const y = TOPO - tamanho;
  const cor = corDoToken('--muted-foreground');
  escreverTexto(folha, textos.esquerda, { x: MARGEM, y, estilo: estilo('regular', tamanho, cor) });
  escreverAlinhadoADireita(folha, textos.direita, {
    x: LARGURA_DA_PAGINA - MARGEM,
    y,
    estilo: estilo('negrito', tamanho),
  });
  traco(folha, { y: y - tamanho, espessura: 0.5, cor: corDoToken('--border') });
  folha.irPara(y - tamanho * 3);
}
