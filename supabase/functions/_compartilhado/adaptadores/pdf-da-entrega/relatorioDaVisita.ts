import type {
  GeradorDoPdfDoRelatorioDaVisita,
  ItemDoRoteiroNaEntrega,
  RelatorioDaVisitaNaEntrega,
  RespostaDoRoteiro,
} from '@central/aplicacao';
import { PDFDocument } from 'pdf-lib';
import {
  escreverCabecalhoDoConteudo,
  escreverCaixaDeTexto,
  escreverParagrafo,
  escreverSobretitulo,
  pular,
} from './blocosDoPdf.ts';
import { desenharLogo } from './capaDaEntrega.ts';
import { corDoToken, type TokenDaEntrega } from './coresDaEntrega.ts';
import {
  abrirFolha,
  escreverAlinhadoADireita,
  escreverTexto,
  estilo,
  garantirEspaco,
  LARGURA_DA_PAGINA,
  LARGURA_UTIL,
  MARGEM,
  traco,
  type Folha,
} from './folhaDoPdf.ts';
import { formatarDataEHora, formatarDia } from './formatos.ts';
import { desenharTabela, type Coluna, type LinhaDaTabela } from './tabelaDoPdf.ts';

const PRODUTOR = 'Central Máxima';
const TITULO = 'Relatório da visita';
const TAMANHO_DO_TITULO = 32;
const TAMANHO_DO_SUBTITULO = 18;
const TAMANHO_DO_CORPO = 11;
const TAMANHO_DO_RODAPE = 9;
const ENTRELINHA = 16;
const RESPIRO = 28;
const ALTURA_DO_TRACO = 72;
const PRIMEIRA_LINHA_DO_RODAPE = 58;
const SEGUNDA_LINHA_DO_RODAPE = 46;
const SEM_RESPOSTA = 'Sem resposta';

type MarcaDaResposta = { readonly palavra: string; readonly token: TokenDaEntrega };

const RESPOSTAS: Readonly<Record<RespostaDoRoteiro, MarcaDaResposta>> = {
  ok: { palavra: 'Ok', token: '--status-ok' },
  atencao: { palavra: 'Atenção', token: '--status-warning' },
  problema: { palavra: 'Problema', token: '--status-danger' },
};

const COLUNAS: ReadonlyArray<Coluna> = [
  { titulo: 'Item', largura: LARGURA_UTIL * 0.3, alinhamento: 'esquerda' },
  { titulo: 'Situação', largura: LARGURA_UTIL * 0.18, alinhamento: 'esquerda' },
  { titulo: 'Observação', largura: LARGURA_UTIL * 0.52, alinhamento: 'esquerda' },
];

export function textosDoRelatorioDaVisita({ visita, numero, geradoEm }: RelatorioDaVisitaNaEntrega) {
  const { fazenda } = visita;
  const local = [fazenda.municipio, fazenda.uf === null ? null : `(${fazenda.uf})`].filter((parte) => parte !== null);
  return {
    sobretitulo: `Entrega de consultoria · versão ${String(numero)}`,
    periodo: `Visita de ${formatarDia(visita.dia)}`,
    cliente: `${fazenda.cliente} · ${fazenda.nome}`,
    local: local.join(' '),
    consultor: `Consultoria: ${visita.consultor} · Máxima Agronegócios`,
    data: `Visita concluída em ${formatarDataEHora(geradoEm, fazenda.fuso)}`,
    versao: `Versão ${String(numero)} · relatório da visita de ${formatarDia(visita.dia)} por ${visita.consultor}`,
    geracao: `Gerado em ${formatarDataEHora(geradoEm, fazenda.fuso)} · ${PRODUTOR} · documento confidencial do cliente`,
  };
}

export function resumoDoRoteiro(roteiro: ReadonlyArray<ItemDoRoteiroNaEntrega>): string {
  const contar = (resposta: RespostaDoRoteiro | null) => roteiro.filter((item) => item.resposta === resposta).length;
  const partes = [
    `${String(roteiro.length)} itens`,
    `${String(contar('ok'))} ok`,
    `${String(contar('atencao'))} em atenção`,
    `${String(contar('problema'))} com problema`,
    `${String(contar(null))} sem resposta`,
  ];
  return `Roteiro: ${partes.join(' · ')}`;
}

function escreverLinha(folha: Folha, texto: string, estiloDoTexto = estilo('regular', TAMANHO_DO_CORPO)): void {
  folha.descer(ENTRELINHA);
  escreverTexto(folha, texto, { x: MARGEM, y: folha.y(), estilo: estiloDoTexto });
}

function escreverAbertura(folha: Folha, relatorio: RelatorioDaVisitaNaEntrega): void {
  const textos = textosDoRelatorioDaVisita(relatorio);
  desenharLogo(folha);
  pular(folha, RESPIRO * 2);
  escreverSobretitulo(folha, textos.sobretitulo);
  folha.descer(TAMANHO_DO_TITULO);
  escreverTexto(folha, TITULO, { x: MARGEM, y: folha.y(), estilo: estilo('titulo', TAMANHO_DO_TITULO) });
  folha.descer(TAMANHO_DO_SUBTITULO * 2);
  escreverTexto(folha, textos.periodo, { x: MARGEM, y: folha.y(), estilo: estilo('titulo', TAMANHO_DO_SUBTITULO) });
  folha.descer(TAMANHO_DO_SUBTITULO);
  traco(folha, { y: folha.y(), espessura: 3, cor: corDoToken('--accent'), largura: RESPIRO * 2 });
  pular(folha, RESPIRO / 2);
  escreverLinha(folha, textos.cliente, estilo('negrito', TAMANHO_DO_CORPO));
  const muted = estilo('regular', TAMANHO_DO_CORPO, corDoToken('--muted-foreground'));
  for (const linha of [textos.local, textos.consultor, textos.data].filter((texto) => texto !== '')) {
    escreverLinha(folha, linha, muted);
  }
}

function escreverTextoCorrido(folha: Folha, titulo: string, texto: string): void {
  pular(folha, RESPIRO);
  escreverSobretitulo(folha, titulo);
  const paragrafos = texto.split(/\n+/).filter((paragrafo) => paragrafo.trim() !== '');
  const corpo = estilo('regular', TAMANHO_DO_CORPO);
  if (paragrafos.length === 0) {
    escreverParagrafo(folha, 'Sem texto registrado na visita.');
    return;
  }
  for (const paragrafo of paragrafos) escreverParagrafo(folha, paragrafo, corpo);
}

function linhaDoItem(item: ItemDoRoteiroNaEntrega): LinhaDaTabela {
  const resposta = item.resposta === null ? null : RESPOSTAS[item.resposta];
  return {
    tipo: 'comum',
    celulas: [
      { texto: item.item },
      resposta === null
        ? { texto: SEM_RESPOSTA, cor: corDoToken('--muted-foreground') }
        : { texto: resposta.palavra, cor: corDoToken(resposta.token), fonte: 'negrito' },
      { texto: item.observacao },
    ],
  };
}

function escreverRoteiro(folha: Folha, roteiro: ReadonlyArray<ItemDoRoteiroNaEntrega>): void {
  pular(folha, RESPIRO);
  escreverSobretitulo(folha, 'Roteiro da visita');
  escreverParagrafo(folha, resumoDoRoteiro(roteiro));
  if (roteiro.length === 0) return;
  garantirEspaco(folha, ENTRELINHA * 3);
  pular(folha, ENTRELINHA / 2);
  desenharTabela(folha, COLUNAS, roteiro.map(linhaDoItem));
}

function escreverRodapes(folha: Folha, relatorio: RelatorioDaVisitaNaEntrega): void {
  const { versao, geracao } = textosDoRelatorioDaVisita(relatorio);
  const paginas = folha.documento.getPages();
  const negrito = estilo('negrito', TAMANHO_DO_RODAPE);
  const regular = estilo('regular', TAMANHO_DO_RODAPE, corDoToken('--muted-foreground'));
  paginas.forEach((pagina, indice) => {
    folha.usarPagina(pagina);
    traco(folha, { y: ALTURA_DO_TRACO, espessura: 1, cor: corDoToken('--foreground') });
    escreverTexto(folha, versao, { x: MARGEM, y: PRIMEIRA_LINHA_DO_RODAPE, estilo: negrito });
    escreverTexto(folha, geracao, { x: MARGEM, y: SEGUNDA_LINHA_DO_RODAPE, estilo: regular });
    const numero = `Página ${String(indice + 1)} de ${String(paginas.length)}`;
    const direita = { x: LARGURA_DA_PAGINA - MARGEM, y: SEGUNDA_LINHA_DO_RODAPE, estilo: negrito };
    escreverAlinhadoADireita(folha, numero, direita);
  });
}

function descreverDocumento(documento: PDFDocument, relatorio: RelatorioDaVisitaNaEntrega): void {
  const { visita, numero, geradoEm } = relatorio;
  documento.setTitle(`${visita.fazenda.nome} · ${TITULO} · versão ${String(numero)}`);
  documento.setAuthor(visita.consultor);
  documento.setCreator(PRODUTOR);
  documento.setProducer(PRODUTOR);
  documento.setCreationDate(new Date(geradoEm));
  documento.setModificationDate(new Date(geradoEm));
}

export async function gerarPdfDoRelatorioDaVisita(relatorio: RelatorioDaVisitaNaEntrega): Promise<Uint8Array> {
  const documento = await PDFDocument.create({ updateMetadata: false });
  descreverDocumento(documento, relatorio);
  const folha = await abrirFolha(documento);
  folha.aoAbrirPagina((aberta) => {
    escreverCabecalhoDoConteudo(aberta, {
      esquerda: `${relatorio.visita.fazenda.nome} · ${TITULO} · ${formatarDia(relatorio.visita.dia)}`,
      direita: `Versão ${String(relatorio.numero)}`,
    });
  });
  escreverAbertura(folha, relatorio);
  if (relatorio.comentario !== null) {
    pular(folha, RESPIRO);
    escreverCaixaDeTexto(folha, { titulo: 'Comentário da entrega', texto: relatorio.comentario });
  }
  escreverTextoCorrido(folha, 'Objetivo da visita', relatorio.visita.objetivo);
  escreverTextoCorrido(folha, 'Relatório', relatorio.visita.relatorio);
  escreverRoteiro(folha, relatorio.visita.roteiro);
  escreverRodapes(folha, relatorio);
  return documento.save({ useObjectStreams: false });
}

export const geradorDoPdfDoRelatorioDaVisita = {
  gerar: gerarPdfDoRelatorioDaVisita,
} satisfies GeradorDoPdfDoRelatorioDaVisita;
