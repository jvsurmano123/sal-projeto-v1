import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';

export type LinhaDoDocumentoDeDespesas = {
  readonly dia: string;
  readonly descricao: string;
  readonly categoria: string;
  readonly destino: string;
  readonly valor: number;
  readonly comprovante: string;
};

export type DocumentoDeDespesas = {
  readonly titulo: string;
  readonly subtitulo: string;
  readonly geradoEm: string;
  readonly linhas: ReadonlyArray<LinhaDoDocumentoDeDespesas>;
  readonly total: number;
  readonly rodape: string;
};

const LARGURA = 595.28;
const ALTURA = 841.89;
const MARGEM = 48;
const TOPO = ALTURA - MARGEM;
const LIMITE_DO_RODAPE = MARGEM + 40;
const ENTRELINHA = 14;
const TAMANHO_DO_TITULO = 16;
const TAMANHO_DO_SUBTITULO = 10;
const TAMANHO_DO_APOIO = 8;
const TAMANHO_DO_TEXTO = 9;
const COLUNA_DO_VALOR = LARGURA - MARGEM - 52;
const X_DO_TOTAL = LARGURA - MARGEM - 220;
const COLUNAS = { data: MARGEM, descricao: MARGEM + 44, destino: MARGEM + 250, comprovante: MARGEM + 380 } as const;
const COR_DO_TEXTO = rgb(0.16, 0.13, 0.1);
const COR_DO_APAGADO = rgb(0.42, 0.38, 0.32);
const COR_DA_LINHA = rgb(0.83, 0.81, 0.76);

type Fontes = { readonly normal: PDFFont; readonly negrito: PDFFont };

type Traco = {
  readonly valor: string;
  readonly x: number;
  readonly y: number;
  readonly tamanho: number;
  readonly cor: RGB;
  readonly fonte: PDFFont;
};

type Celula = Omit<Traco, 'y'>;

type Folha = {
  readonly pagina: () => PDFPage;
  readonly y: () => number;
  readonly descer: (altura: number) => void;
  readonly novaPagina: () => void;
  readonly escrever: (traco: Traco) => void;
};

function criarFolha(pdf: PDFDocument): Folha {
  let pagina = pdf.addPage([LARGURA, ALTURA]);
  let y = TOPO;
  return {
    pagina: () => pagina,
    y: () => y,
    descer: (altura) => {
      y -= altura;
    },
    novaPagina: () => {
      pagina = pdf.addPage([LARGURA, ALTURA]);
      y = TOPO;
    },
    escrever: (traco) => {
      pagina.drawText(traco.valor, {
        x: traco.x,
        y: traco.y,
        size: traco.tamanho,
        font: traco.fonte,
        color: traco.cor,
      });
    },
  };
}

function reais(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function diaCurto(dia: string): string {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
}

function cortar(texto: string, limite: number): string {
  return texto.length <= limite ? texto : `${texto.slice(0, limite - 1)}…`;
}

function escreverCelula(folha: Folha, celula: Celula): void {
  folha.escrever({ ...celula, y: folha.y() });
}

function escreverCelulas(folha: Folha, celulas: ReadonlyArray<Celula>): void {
  for (const celula of celulas) escreverCelula(folha, celula);
}

function linhaHorizontal(folha: Folha, x: number, largura: number): void {
  folha.pagina().drawLine({
    start: { x, y: folha.y() },
    end: { x: x + largura, y: folha.y() },
    thickness: 0.7,
    color: COR_DA_LINHA,
  });
}

function colunas(folha: Folha, fontes: Fontes): void {
  const celulas: ReadonlyArray<Celula> = [
    { valor: 'Data', x: COLUNAS.data, tamanho: TAMANHO_DO_APOIO, cor: COR_DO_APAGADO, fonte: fontes.negrito },
    { valor: 'Descrição', x: COLUNAS.descricao, tamanho: TAMANHO_DO_APOIO, cor: COR_DO_APAGADO, fonte: fontes.negrito },
    {
      valor: 'Cliente · visita',
      x: COLUNAS.destino,
      tamanho: TAMANHO_DO_APOIO,
      cor: COR_DO_APAGADO,
      fonte: fontes.negrito,
    },
    {
      valor: 'Comprovante',
      x: COLUNAS.comprovante,
      tamanho: TAMANHO_DO_APOIO,
      cor: COR_DO_APAGADO,
      fonte: fontes.negrito,
    },
    { valor: 'Valor', x: COLUNA_DO_VALOR, tamanho: TAMANHO_DO_APOIO, cor: COR_DO_APAGADO, fonte: fontes.negrito },
  ];
  escreverCelulas(folha, celulas);
  folha.descer(TAMANHO_DO_APOIO);
  linhaHorizontal(folha, MARGEM, LARGURA - 2 * MARGEM);
  folha.descer(ENTRELINHA);
}

function celula(campos: {
  readonly valor: string;
  readonly x: number;
  readonly cor: RGB;
  readonly fonte: PDFFont;
}): Celula {
  return { ...campos, tamanho: TAMANHO_DO_TEXTO };
}

function linhaDaTabela(folha: Folha, linha: LinhaDoDocumentoDeDespesas, fontes: Fontes): void {
  const fonte = fontes.normal;
  const celulas = [
    celula({ valor: diaCurto(linha.dia), x: COLUNAS.data, cor: COR_DO_TEXTO, fonte }),
    celula({
      valor: cortar(`${linha.categoria} · ${linha.descricao}`, 40),
      x: COLUNAS.descricao,
      cor: COR_DO_TEXTO,
      fonte,
    }),
    celula({ valor: cortar(linha.destino, 26), x: COLUNAS.destino, cor: COR_DO_APAGADO, fonte }),
    celula({ valor: cortar(linha.comprovante, 12), x: COLUNAS.comprovante, cor: COR_DO_APAGADO, fonte }),
    celula({ valor: reais(linha.valor), x: COLUNA_DO_VALOR, cor: COR_DO_TEXTO, fonte }),
  ];
  escreverCelulas(folha, celulas);
  folha.descer(ENTRELINHA);
}

function tabela(folha: Folha, linhas: ReadonlyArray<LinhaDoDocumentoDeDespesas>, fontes: Fontes): void {
  for (const linha of linhas) {
    if (folha.y() < LIMITE_DO_RODAPE) {
      folha.novaPagina();
      colunas(folha, fontes);
    }
    linhaDaTabela(folha, linha, fontes);
  }
}

function cabecalho(folha: Folha, documento: DocumentoDeDespesas, fontes: Fontes): void {
  const { titulo, subtitulo, geradoEm } = documento;
  folha.escrever({
    valor: titulo,
    x: MARGEM,
    y: folha.y(),
    tamanho: TAMANHO_DO_TITULO,
    cor: COR_DO_TEXTO,
    fonte: fontes.negrito,
  });
  folha.descer(20);
  const linhas = [
    { valor: cortar(subtitulo, 90), tamanho: TAMANHO_DO_SUBTITULO },
    { valor: `Gerado em ${geradoEm}`, tamanho: TAMANHO_DO_APOIO },
  ];
  for (const linha of linhas) {
    folha.escrever({ ...linha, x: MARGEM, y: folha.y(), cor: COR_DO_APAGADO, fonte: fontes.normal });
    folha.descer(12);
  }
}

function totais(folha: Folha, total: number, fontes: Fontes): void {
  folha.descer(6);
  linhaHorizontal(folha, X_DO_TOTAL, LARGURA - MARGEM - X_DO_TOTAL);
  folha.descer(16);
  const larguraDoRotulo = fontes.negrito.widthOfTextAtSize('Total', TAMANHO_DO_SUBTITULO);
  const celulas: ReadonlyArray<Celula> = [
    { valor: 'Total', x: X_DO_TOTAL, tamanho: TAMANHO_DO_SUBTITULO, cor: COR_DO_TEXTO, fonte: fontes.negrito },
    {
      valor: reais(total),
      x: X_DO_TOTAL + larguraDoRotulo + 12,
      tamanho: TAMANHO_DO_SUBTITULO,
      cor: COR_DO_TEXTO,
      fonte: fontes.negrito,
    },
  ];
  escreverCelulas(folha, celulas);
  folha.descer(24);
}

function rodape(folha: Folha, texto: string, fontes: Fontes): void {
  for (const parte of texto.split('\n')) {
    folha.escrever({
      valor: cortar(parte, 110),
      x: MARGEM,
      y: folha.y(),
      tamanho: TAMANHO_DO_APOIO,
      cor: COR_DO_APAGADO,
      fonte: fontes.normal,
    });
    folha.descer(12);
  }
}

export async function gerarPdfDasDespesas(documento: DocumentoDeDespesas): Promise<Uint8Array> {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle(documento.titulo);
  pdf.setAuthor('Central Máxima');
  pdf.setCreator('Central Máxima');
  pdf.setProducer('Central Máxima');
  const fontes: Fontes = {
    normal: await pdf.embedFont(StandardFonts.Helvetica),
    negrito: await pdf.embedFont(StandardFonts.HelveticaBold),
  };
  const folha = criarFolha(pdf);
  cabecalho(folha, documento, fontes);
  colunas(folha, fontes);
  tabela(folha, documento.linhas, fontes);
  totais(folha, documento.total, fontes);
  rodape(folha, documento.rodape, fontes);
  return pdf.save({ useObjectStreams: false });
}
