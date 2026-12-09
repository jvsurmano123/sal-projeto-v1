import type { SaidaDoRelatorio } from '@central/contratos';
import { PDFDocument } from 'pdf-lib';
import {
  escreverCabecalhoDoConteudo,
  escreverParagrafo,
  escreverSobretitulo,
  escreverTituloDaPagina,
  pular,
} from './blocosDoPdf.ts';
import { abrirFolha, type Folha } from './folhaDoPdf.ts';
import { desenharTabela, type Coluna, type LinhaDaTabela } from './tabelaDoPdf.ts';

export type LinhaDoRelatorio = {
  readonly dia: string;
  readonly retiro: string;
  readonly pasto: string;
  readonly sacos: number;
  readonly cocho: string;
  readonly sobra: string;
  readonly autor: string;
  readonly envio: string;
  readonly desvio: string;
};

export type RelatorioDoHistorico = {
  readonly fazenda: string;
  readonly saida: SaidaDoRelatorio;
  readonly inicio: string;
  readonly fim: string;
  readonly geradoEm: Date;
  readonly linhas: ReadonlyArray<LinhaDoRelatorio>;
};

const TITULO: Readonly<Record<SaidaDoRelatorio, string>> = {
  auditoria: 'Auditoria das distribuições',
  desvios: 'Desvios das distribuições',
};

const COLUNAS_DA_AUDITORIA: ReadonlyArray<Coluna> = [
  { titulo: 'Dia', largura: 74, alinhamento: 'esquerda' },
  { titulo: 'Retiro', largura: 76, alinhamento: 'esquerda' },
  { titulo: 'Pasto', largura: 84, alinhamento: 'esquerda' },
  { titulo: 'Sacos', largura: 42, alinhamento: 'direita' },
  { titulo: 'Cocho', largura: 52, alinhamento: 'esquerda' },
  { titulo: 'Sobra', largura: 60, alinhamento: 'esquerda' },
  { titulo: 'Lançado por', largura: 71, alinhamento: 'esquerda' },
];

const COLUNAS_DOS_DESVIOS: ReadonlyArray<Coluna> = [
  { titulo: 'Dia', largura: 74, alinhamento: 'esquerda' },
  { titulo: 'Retiro', largura: 76, alinhamento: 'esquerda' },
  { titulo: 'Pasto', largura: 84, alinhamento: 'esquerda' },
  { titulo: 'Sacos', largura: 42, alinhamento: 'direita' },
  { titulo: 'Lançado por', largura: 71, alinhamento: 'esquerda' },
  { titulo: 'Desvio', largura: 124, alinhamento: 'esquerda' },
];

function celulas(textos: ReadonlyArray<string>): LinhaDaTabela {
  return { celulas: textos.map((texto) => ({ texto })), tipo: 'comum' };
}

function linhasDaAuditoria(linhas: ReadonlyArray<LinhaDoRelatorio>): ReadonlyArray<LinhaDaTabela> {
  return linhas.map((linha) =>
    celulas([linha.dia, linha.retiro, linha.pasto, String(linha.sacos), linha.cocho, linha.sobra, linha.autor]),
  );
}

function linhasDosDesvios(linhas: ReadonlyArray<LinhaDoRelatorio>): ReadonlyArray<LinhaDaTabela> {
  const comDesvio = linhas.filter((linha) => linha.desvio !== '');
  return comDesvio.map((linha) =>
    celulas([linha.dia, linha.retiro, linha.pasto, String(linha.sacos), linha.autor, linha.desvio]),
  );
}

function totalDaAuditoria(linhas: ReadonlyArray<LinhaDoRelatorio>): LinhaDaTabela {
  const sacos = linhas.reduce((soma, linha) => soma + linha.sacos, 0);
  return {
    celulas: [
      { texto: 'Total' },
      { texto: '' },
      { texto: `${String(linhas.length)} lançamentos` },
      { texto: String(sacos) },
      { texto: '' },
      { texto: '' },
      { texto: '' },
    ],
    tipo: 'total',
  };
}

export async function gerarPdfDoHistorico(relatorio: RelatorioDoHistorico): Promise<Uint8Array> {
  const documento = await PDFDocument.create({ updateMetadata: false });
  documento.setTitle(`${relatorio.fazenda} · ${TITULO[relatorio.saida]}`);
  documento.setCreator('Central Máxima');
  documento.setProducer('Central Máxima');
  documento.setCreationDate(relatorio.geradoEm);
  const folha = await abrirFolha(documento);
  folha.aoAbrirPagina((aberta) => {
    escreverCabecalhoDoConteudo(aberta, {
      esquerda: `${relatorio.fazenda} · ${TITULO[relatorio.saida]}`,
      direita: `${relatorio.inicio} a ${relatorio.fim}`,
    });
  });
  escreverTituloDaPagina(folha, TITULO[relatorio.saida]);
  escreverSobretitulo(folha, `${relatorio.fazenda} · ${relatorio.inicio} a ${relatorio.fim}`);
  pular(folha, 4);
  desenharRelatorio(folha, relatorio);
  pular(folha, 8);
  escreverParagrafo(
    folha,
    `Gerado pela Central em ${relatorio.geradoEm.toISOString().slice(0, 10)}. Confira antes de entregar.`,
  );
  return documento.save({ useObjectStreams: false });
}

function desenharRelatorio(folha: Folha, relatorio: RelatorioDoHistorico): void {
  const auditoria = relatorio.saida === 'auditoria';
  const tabela = auditoria ? linhasDaAuditoria(relatorio.linhas) : linhasDosDesvios(relatorio.linhas);
  if (tabela.length === 0) {
    escreverParagrafo(folha, 'Nenhum registro no período.');
    return;
  }
  const linhas = auditoria ? [...tabela, totalDaAuditoria(relatorio.linhas)] : tabela;
  desenharTabela(folha, auditoria ? COLUNAS_DA_AUDITORIA : COLUNAS_DOS_DESVIOS, linhas);
}
