import type { GeradorDoPdfDoRelatorioMontado, RelatorioMontadoNaEntrega } from '@central/aplicacao';
import { TITULOS_DO_RELATORIO } from '@central/dominio';
import { PDFDocument } from 'pdf-lib';
import { escreverCabecalhoDoConteudo, escreverParagrafo, escreverSobretitulo, pular } from './blocosDoPdf.ts';
import { desenharLogo } from './capaDaEntrega.ts';
import { corDoToken } from './coresDaEntrega.ts';
import {
  abrirFolha,
  escreverAlinhadoADireita,
  escreverTexto,
  estilo,
  LARGURA_DA_PAGINA,
  larguraDoTexto,
  LARGURA_UTIL,
  MARGEM,
  traco,
  type EstiloDoTexto,
  type Folha,
} from './folhaDoPdf.ts';
import { formatarDataEHora, formatarDia } from './formatos.ts';
import { embutirFotos } from './fotosNoPdf.ts';
import { escreverAcoes, escreverOQueVimos, escreverSecao, escreverTextoCorrido } from './itensDaVisitaNoPdf.ts';

const PRODUTOR = 'Central Máxima';
const TITULO = 'Relatório da visita';
const TAMANHO_DO_TITULO = 32;
const TAMANHO_DO_SUBTITULO = 18;
const TAMANHO_DO_CORPO = 11;
const TAMANHO_DO_RODAPE = 9;
const RESPIRO = 28;
const ALTURA_DO_TRACO = 72;
const PRIMEIRA_LINHA_DO_RODAPE = 58;
const SEGUNDA_LINHA_DO_RODAPE = 46;
const TAMANHO_DO_CABECALHO = 9;
const LARGURA_DO_NOME_NO_CABECALHO = LARGURA_UTIL * 0.55;
const CORTE = '...';

export function textosDoRelatorioDaVisita(entrega: RelatorioMontadoNaEntrega) {
  const { relatorio, fazenda, numero, geradoEm, concluidaEm } = entrega;
  const dia = formatarDia(relatorio.dia);
  const local = [fazenda.municipio, fazenda.uf === null ? null : `(${fazenda.uf})`].filter((parte) => parte !== null);
  return {
    sobretitulo: `Entrega de consultoria · versão ${String(numero)}`,
    periodo: `Visita de ${dia}`,
    cliente: `${fazenda.cliente} · ${fazenda.nome}`,
    local: local.join(' '),
    consultor: `Consultoria: ${relatorio.consultor} · Máxima Agronegócios`,
    data: `Visita concluída em ${formatarDataEHora(concluidaEm, fazenda.fuso)}`,
    objetivo: relatorio.objetivo.trim() === '' ? '' : `Objetivo: ${relatorio.objetivo.trim()}`,
    versao: `Versão ${String(numero)} · relatório da visita de ${dia} por ${relatorio.consultor}`,
    geracao: `Gerado em ${formatarDataEHora(geradoEm, fazenda.fuso)} · ${PRODUTOR} · documento confidencial do cliente`,
  };
}

function cortarNaLargura(folha: Folha, texto: string, medida: { estilo: EstiloDoTexto; largura: number }): string {
  if (larguraDoTexto(folha, texto, medida.estilo) <= medida.largura) return texto;
  let fim = texto.length;
  while (fim > 0 && larguraDoTexto(folha, texto.slice(0, fim) + CORTE, medida.estilo) > medida.largura) fim -= 1;
  return texto.slice(0, fim).trimEnd() + CORTE;
}

function escreverAbertura(folha: Folha, relatorio: RelatorioMontadoNaEntrega): void {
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
  escreverParagrafo(folha, textos.cliente, estilo('negrito', TAMANHO_DO_CORPO));
  const muted = estilo('regular', TAMANHO_DO_CORPO, corDoToken('--muted-foreground'));
  for (const linha of [textos.local, textos.consultor, textos.data, textos.objetivo].filter((texto) => texto !== '')) {
    escreverParagrafo(folha, linha, muted);
  }
}

function escreverRodapes(folha: Folha, relatorio: RelatorioMontadoNaEntrega): void {
  const { versao, geracao } = textosDoRelatorioDaVisita(relatorio);
  const paginas = folha.documento.getPages();
  const negrito = estilo('negrito', TAMANHO_DO_RODAPE);
  const identificacao = cortarNaLargura(folha, versao, { estilo: negrito, largura: LARGURA_UTIL });
  const regular = estilo('regular', TAMANHO_DO_RODAPE, corDoToken('--muted-foreground'));
  paginas.forEach((pagina, indice) => {
    folha.usarPagina(pagina);
    traco(folha, { y: ALTURA_DO_TRACO, espessura: 1, cor: corDoToken('--foreground') });
    escreverTexto(folha, identificacao, { x: MARGEM, y: PRIMEIRA_LINHA_DO_RODAPE, estilo: negrito });
    escreverTexto(folha, geracao, { x: MARGEM, y: SEGUNDA_LINHA_DO_RODAPE, estilo: regular });
    const numero = `Página ${String(indice + 1)} de ${String(paginas.length)}`;
    const direita = { x: LARGURA_DA_PAGINA - MARGEM, y: SEGUNDA_LINHA_DO_RODAPE, estilo: negrito };
    escreverAlinhadoADireita(folha, numero, direita);
  });
}

function descreverDocumento(documento: PDFDocument, relatorio: RelatorioMontadoNaEntrega): void {
  const { relatorio: montado, fazenda, numero, geradoEm } = relatorio;
  documento.setTitle(`${fazenda.nome} · ${TITULO} · versão ${String(numero)}`);
  documento.setAuthor(montado.consultor);
  documento.setCreator(PRODUTOR);
  documento.setProducer(PRODUTOR);
  documento.setCreationDate(new Date(geradoEm));
  documento.setModificationDate(new Date(geradoEm));
}

function prepararCabecalho(folha: Folha, { fazenda, relatorio, numero }: RelatorioMontadoNaEntrega): void {
  const nome = cortarNaLargura(folha, fazenda.nome, {
    estilo: estilo('regular', TAMANHO_DO_CABECALHO),
    largura: LARGURA_DO_NOME_NO_CABECALHO,
  });
  folha.aoAbrirPagina((aberta) => {
    escreverCabecalhoDoConteudo(aberta, {
      esquerda: `${nome} · ${TITULO} · ${formatarDia(relatorio.dia)}`,
      direita: `Versão ${String(numero)}`,
    });
  });
}

export async function gerarPdfDoRelatorioDaVisita(entrega: RelatorioMontadoNaEntrega): Promise<Uint8Array> {
  const { relatorio, comentario, fotos } = entrega;
  const documento = await PDFDocument.create({ updateMetadata: false });
  descreverDocumento(documento, entrega);
  const folha = await abrirFolha(documento);
  const imagens = await embutirFotos(folha, fotos);
  prepararCabecalho(folha, entrega);
  escreverAbertura(folha, entrega);
  if (comentario !== null) {
    escreverSecao(folha, 'Comentário da entrega');
    escreverTextoCorrido(folha, comentario, '');
  }
  escreverSecao(folha, TITULOS_DO_RELATORIO.resumo);
  escreverTextoCorrido(folha, relatorio.resumo, 'O resumo ainda não foi escrito.');
  escreverOQueVimos(folha, relatorio, imagens);
  escreverAcoes(folha, relatorio);
  escreverRodapes(folha, entrega);
  return documento.save({ useObjectStreams: false });
}

export const geradorDoPdfDoRelatorioDaVisita = {
  gerar: gerarPdfDoRelatorioDaVisita,
} satisfies GeradorDoPdfDoRelatorioMontado;
