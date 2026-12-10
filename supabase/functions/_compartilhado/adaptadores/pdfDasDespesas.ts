import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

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
const COR_DO_TEXTO = rgb(0.16, 0.13, 0.1);
const COR_DO_APAGADO = rgb(0.42, 0.38, 0.32);
const COR_DA_LINHA = rgb(0.83, 0.81, 0.76);
const TAMANHO_DO_TEXTO = 9;
const ENTRELINHA = 14;

function reais(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function diaCurto(dia: string): string {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
}

function cortar(texto: string, limite: number): string {
  return texto.length <= limite ? texto : `${texto.slice(0, limite - 1)}…`;
}

export async function gerarPdfDasDespesas(documento: DocumentoDeDespesas): Promise<Uint8Array> {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle(documento.titulo);
  pdf.setAuthor('Central Máxima');
  pdf.setCreator('Central Máxima');
  pdf.setProducer('Central Máxima');
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  let pagina = pdf.addPage([LARGURA, ALTURA]);
  let y = ALTURA - MARGEM;

  const novaPagina = () => {
    pagina = pdf.addPage([LARGURA, ALTURA]);
    y = ALTURA - MARGEM;
  };
  const escrever = (
    texto: string,
    x: number,
    tamanho: number,
    fonte: typeof normal,
    cor = COR_DO_TEXTO,
  ) => {
    pagina.drawText(texto, { x, y, size: tamanho, font: fonte, color: cor });
  };

  escrever(documento.titulo, MARGEM, 16, negrito);
  y -= 20;
  escrever(cortar(documento.subtitulo, 90), MARGEM, 10, normal, COR_DO_APAGADO);
  y -= 12;
  escrever(`Gerado em ${documento.geradoEm}`, MARGEM, 8, normal, COR_DO_APAGADO);
  y -= 24;

  const colunas = [MARGEM, MARGEM + 44, MARGEM + 250, MARGEM + 380, MARGEM + 452];
  escrever('Data', colunas[0] ?? MARGEM, 8, negrito, COR_DO_APAGADO);
  escrever('Descrição', colunas[1] ?? MARGEM, 8, negrito, COR_DO_APAGADO);
  escrever('Cliente · visita', colunas[2] ?? MARGEM, 8, negrito, COR_DO_APAGADO);
  escrever('Comprovante', colunas[3] ?? MARGEM, 8, negrito, COR_DO_APAGADO);
  escrever('Valor', LARGURA - MARGEM - 52, 8, negrito, COR_DO_APAGADO);
  y -= 8;
  pagina.drawLine({
    start: { x: MARGEM, y },
    end: { x: LARGURA - MARGEM, y },
    thickness: 0.7,
    color: COR_DA_LINHA,
  });
  y -= ENTRELINHA;

  for (const linha of documento.linhas) {
    if (y < MARGEM + 40) novaPagina();
    const descricao = cortar(`${linha.categoria} · ${linha.descricao}`, 40);
    const destino = cortar(linha.destino, 26);
    escrever(diaCurto(linha.dia), colunas[0] ?? MARGEM, TAMANHO_DO_TEXTO, normal);
    escrever(descricao, colunas[1] ?? MARGEM, TAMANHO_DO_TEXTO, normal);
    escrever(destino, colunas[2] ?? MARGEM, TAMANHO_DO_TEXTO, normal, COR_DO_APAGADO);
    escrever(linha.comprovante, colunas[3] ?? MARGEM, TAMANHO_DO_TEXTO, normal, COR_DO_APAGADO);
    escrever(reais(linha.valor), LARGURA - MARGEM - 52, TAMANHO_DO_TEXTO, normal);
    y -= ENTRELINHA;
  }

  y -= 6;
  pagina.drawLine({
    start: { x: LARGURA - MARGEM - 220, y },
    end: { x: LARGURA - MARGEM, y },
    thickness: 0.7,
    color: COR_DA_LINHA,
  });
  y -= 16;
  escrever('Total', LARGURA - MARGEM - 220, 10, negrito);
  pagina.drawText(reais(documento.total), {
    x: LARGURA - MARGEM - normal.widthOfTextAtSize(reais(documento.total), 10),
    y,
    size: 10,
    font: negrito,
    color: COR_DO_TEXTO,
  });
  y -= 24;
  for (const parte of documento.rodape.split('\n')) {
    escrever(cortar(parte, 110), MARGEM, 8, normal, COR_DO_APAGADO);
    y -= 12;
  }
  return pdf.save({ useObjectStreams: false });
}

export async function sha256De(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
