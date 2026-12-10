import type { SaidaDoRelatorio } from '@central/contratos';
import { calcularDesvioDeConsumo, type DesvioDeConsumo } from '@central/dominio';
import { PDFDocument } from 'pdf-lib';
import {
  escreverCabecalhoDoConteudo,
  escreverParagrafo,
  escreverSobretitulo,
  escreverTituloDaPagina,
  pular,
} from './blocosDoPdf.ts';
import { formatarNumero } from './formatos.ts';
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
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly esperadoSacos?: number | null;
  readonly realizadoSacos?: number;
  readonly desvioSacos?: DesvioDeConsumo | null;
  readonly problemas?: string;
};

export type LinhaDeDesvioDoLote = {
  readonly retiro: string;
  readonly pasto: string;
  readonly lote: string;
  readonly cabecas: number;
  readonly dias: number;
  readonly esperadoG: number;
  readonly realizadoG: number;
  readonly desvio: DesvioDeConsumo;
};

export type RelatorioDoHistorico = {
  readonly fazenda: string;
  readonly saida: SaidaDoRelatorio;
  readonly inicio: string;
  readonly fim: string;
  readonly geradoEm: Date;
  readonly linhas: ReadonlyArray<LinhaDoRelatorio>;
  readonly desvios?: ReadonlyArray<LinhaDeDesvioDoLote>;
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
  { titulo: 'Retiro', largura: 80, alinhamento: 'esquerda' },
  { titulo: 'Pasto', largura: 90, alinhamento: 'esquerda' },
  { titulo: 'Lote', largura: 78, alinhamento: 'esquerda' },
  { titulo: 'Cab', largura: 35, alinhamento: 'direita' },
  { titulo: 'Dias', largura: 35, alinhamento: 'direita' },
  { titulo: 'Esp. (g)', largura: 55, alinhamento: 'direita' },
  { titulo: 'Real. (g)', largura: 55, alinhamento: 'direita' },
  { titulo: 'Desvio (%)', largura: 70, alinhamento: 'direita' },
];

function celulas(textos: ReadonlyArray<string>): LinhaDaTabela {
  return { celulas: textos.map((texto) => ({ texto })), tipo: 'comum' };
}

function linhasDaAuditoria(linhas: ReadonlyArray<LinhaDoRelatorio>): ReadonlyArray<LinhaDaTabela> {
  return linhas.map((linha) =>
    celulas([linha.dia, linha.retiro, linha.pasto, String(linha.sacos), linha.cocho, linha.sobra, linha.autor]),
  );
}

function linhasDosDesvios(desvios: ReadonlyArray<LinhaDeDesvioDoLote>): ReadonlyArray<LinhaDaTabela> {
  return desvios.map((linha) =>
    celulas([
      linha.retiro,
      linha.pasto,
      linha.lote,
      String(linha.cabecas),
      String(linha.dias),
      formatarNumero(linha.esperadoG),
      formatarNumero(linha.realizadoG),
      linha.desvio.texto,
    ]),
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

function gpsDa(linha: LinhaDoRelatorio): string | null {
  if (linha.latitude === undefined || linha.latitude === null) return null;
  if (linha.longitude === undefined || linha.longitude === null) return null;
  const mapa = `https://www.openstreetmap.org/?mlat=${String(linha.latitude)}&mlon=${String(linha.longitude)}#map=15/${String(linha.latitude)}/${String(linha.longitude)}`;
  return `GPS: ${formatarNumero(linha.latitude, 5)}, ${formatarNumero(linha.longitude, 5)} · mapa: ${mapa}`;
}

function metaDa(linha: LinhaDoRelatorio): string | null {
  if (linha.esperadoSacos === undefined || linha.esperadoSacos === null) return null;
  const desvio = linha.desvioSacos ?? calcularDesvioDeConsumo(linha.esperadoSacos, linha.realizadoSacos ?? 0);
  const texto = `meta ${formatarNumero(linha.esperadoSacos)} sc × real ${formatarNumero(linha.realizadoSacos ?? 0)} sc`;
  return desvio === null ? texto : `${texto} (${desvio.texto})`;
}

function detalheDa(linha: LinhaDoRelatorio): string {
  const partes = [`${linha.dia} · ${linha.pasto}`];
  const gps = gpsDa(linha);
  const meta = metaDa(linha);
  if (gps !== null) partes.push(gps);
  if (meta !== null) partes.push(meta);
  if ((linha.problemas ?? '') !== '') partes.push(linha.problemas ?? '');
  return partes.join(' · ');
}

function detalhesDaAuditoria(folha: Folha, linhas: ReadonlyArray<LinhaDoRelatorio>): void {
  const comDetalhe = linhas.filter(
    (linha) => gpsDa(linha) !== null || metaDa(linha) !== null || (linha.problemas ?? '') !== '',
  );
  if (comDetalhe.length === 0) return;
  pular(folha, 8);
  escreverSobretitulo(folha, 'Detalhamento dos abastecimentos');
  comDetalhe.forEach((linha) => {
    escreverParagrafo(folha, detalheDa(linha));
  });
}

function resumoDosDesvios(folha: Folha, desvios: ReadonlyArray<LinhaDeDesvioDoLote>): void {
  const diasAnimal = desvios.reduce((soma, linha) => soma + linha.cabecas * linha.dias, 0);
  if (diasAnimal <= 0) return;
  const esperadoG = desvios.reduce(
    (soma, linha) => soma + (linha.esperadoG * linha.cabecas * linha.dias) / diasAnimal,
    0,
  );
  const realizadoG = desvios.reduce(
    (soma, linha) => soma + (linha.realizadoG * linha.cabecas * linha.dias) / diasAnimal,
    0,
  );
  const geral = calcularDesvioDeConsumo(esperadoG, realizadoG);
  if (geral === null) return;
  escreverParagrafo(
    folha,
    `Média da fazenda: esperado ${formatarNumero(esperadoG)} g/cab/dia · real ${formatarNumero(realizadoG)} g/cab/dia · desvio ${geral.texto}.`,
  );
  pular(folha, 4);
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
  if (relatorio.saida === 'desvios') escreverSobretitulo(folha, 'Consumo esperado × real por lote');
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
  if (relatorio.saida === 'auditoria') {
    const tabela = linhasDaAuditoria(relatorio.linhas);
    if (tabela.length === 0) {
      escreverParagrafo(folha, 'Nenhum registro no período.');
      return;
    }
    desenharTabela(folha, COLUNAS_DA_AUDITORIA, [...tabela, totalDaAuditoria(relatorio.linhas)]);
    detalhesDaAuditoria(folha, relatorio.linhas);
    return;
  }
  const desvios = relatorio.desvios ?? [];
  if (desvios.length === 0) {
    escreverParagrafo(folha, 'Nenhum lote com meta e consumo no período.');
    return;
  }
  resumoDosDesvios(folha, desvios);
  desenharTabela(folha, COLUNAS_DOS_DESVIOS, linhasDosDesvios(desvios));
}
