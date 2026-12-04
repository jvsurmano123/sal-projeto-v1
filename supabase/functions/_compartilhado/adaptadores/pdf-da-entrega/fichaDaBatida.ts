import type { FichaDaBatida } from '@central/contratos';
import { PDFDocument } from 'pdf-lib';
import { escreverCaixaDeTexto, escreverParagrafo, escreverSobretitulo, escreverTituloDaPagina } from './blocosDoPdf.ts';
import { corDoToken } from './coresDaEntrega.ts';
import {
  abrirFolha,
  escreverAlinhadoADireita,
  escreverTexto,
  estilo,
  garantirEspaco,
  LARGURA_UTIL,
  MARGEM,
  traco,
  type Folha,
} from './folhaDoPdf.ts';

const TAMANHO_DO_VALOR = 11;
const ENTRELINHA_DO_ITEM = 18;
const LARGURA_DA_ASSINATURA = 260;

function escreverLinhaDoIngrediente(folha: Folha, ingrediente: FichaDaBatida['ingredientes'][number]): void {
  garantirEspaco(folha, ENTRELINHA_DO_ITEM);
  folha.descer(ENTRELINHA_DO_ITEM);
  escreverTexto(folha, ingrediente.nome, {
    x: MARGEM,
    y: folha.y() + 3,
    estilo: estilo('regular', TAMANHO_DO_VALOR),
  });
  escreverAlinhadoADireita(folha, `${String(ingrediente.quilos)} kg`, {
    x: MARGEM + LARGURA_UTIL,
    y: folha.y() + 3,
    estilo: estilo('negrito', TAMANHO_DO_VALOR),
  });
}

function escreverIdentificacao(folha: Folha, ficha: FichaDaBatida): void {
  escreverTituloDaPagina(folha, 'Ficha da batida');
  escreverSobretitulo(folha, `${ficha.nomeDaFazenda} · ${ficha.dia}`);
  escreverParagrafo(folha, `Suplemento: ${ficha.suplemento}`, estilo('negrito', TAMANHO_DO_VALOR));
  escreverParagrafo(folha, `Fórmula: ${ficha.formula}`, estilo('regular', TAMANHO_DO_VALOR));
  escreverParagrafo(folha, `Sacos fabricados: ${String(ficha.sacos)}`, estilo('negrito', TAMANHO_DO_VALOR));
}

function escreverAssinatura(folha: Folha, responsavel: string): void {
  folha.descer(36);
  traco(folha, { y: folha.y(), espessura: 0.8, cor: corDoToken('--foreground'), largura: LARGURA_DA_ASSINATURA });
  folha.descer(14);
  escreverTexto(folha, `Assinatura de ${responsavel}`, {
    x: MARGEM,
    y: folha.y(),
    estilo: estilo('regular', 9, corDoToken('--muted-foreground')),
  });
}

function escreverIngredientes(folha: Folha, ficha: FichaDaBatida): void {
  const total = ficha.ingredientes.reduce((soma, { quilos }) => soma + quilos, 0);
  escreverSobretitulo(folha, 'Ingredientes');
  for (const ingrediente of ficha.ingredientes) escreverLinhaDoIngrediente(folha, ingrediente);
  garantirEspaco(folha, ENTRELINHA_DO_ITEM);
  folha.descer(ENTRELINHA_DO_ITEM);
  escreverTexto(folha, `Total de ingredientes: ${String(total)} kg`, {
    x: MARGEM,
    y: folha.y() + 3,
    estilo: estilo('negrito', TAMANHO_DO_VALOR),
  });
}

function escreverRodapeDaFicha(folha: Folha, ficha: FichaDaBatida): void {
  folha.descer(16);
  escreverCaixaDeTexto(folha, {
    titulo: 'Observação',
    texto: ficha.observacao === null || ficha.observacao.trim() === '' ? 'Sem observação.' : ficha.observacao,
  });
  folha.descer(28);
  escreverTexto(folha, `Responsável: ${ficha.responsavel}`, {
    x: MARGEM,
    y: folha.y(),
    estilo: estilo('regular', TAMANHO_DO_VALOR),
  });
  escreverAssinatura(folha, ficha.responsavel);
}

export async function gerarPdfDaFichaDaBatida(ficha: FichaDaBatida): Promise<Uint8Array> {
  const documento = await PDFDocument.create({ updateMetadata: false });
  documento.setTitle(`Ficha da batida · ${ficha.suplemento}`);
  documento.setAuthor(ficha.responsavel);
  documento.setCreator('Central Máxima');
  const folha = await abrirFolha(documento);
  escreverIdentificacao(folha, ficha);
  folha.descer(10);
  escreverIngredientes(folha, ficha);
  escreverRodapeDaFicha(folha, ficha);
  return documento.save({ useObjectStreams: false });
}
