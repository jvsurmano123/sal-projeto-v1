import type { ConteudoDaEntrega, GeradorDoPdfDaEntrega, RelatorioDaEntrega } from '@central/aplicacao';
import { PDFDocument } from 'pdf-lib';
import { escreverCabecalhoDoConteudo } from './blocosDoPdf.ts';
import { desenharCapa, identidadeDoDocumento } from './capaDaEntrega.ts';
import { abrirFolha, type Folha } from './folhaDoPdf.ts';
import { desenharFechamento } from './paginaDoFechamento.ts';
import { desenharLotacao } from './paginaDaLotacao.ts';
import { desenharPan } from './paginaDoPan.ts';
import { desenharPlanejamento } from './paginaDoPlanejamento.ts';
import { escreverRodapes } from './rodapeDaEntrega.ts';

const PRODUTOR = 'Central Máxima';

function desenharConteudo(folha: Folha, conteudo: ConteudoDaEntrega): void {
  switch (conteudo.tipo) {
    case 'carga_suporte':
      desenharLotacao(folha, conteudo);
      return;
    case 'planejamento_alimentar':
      desenharPlanejamento(folha, conteudo);
      return;
    case 'pan':
      desenharPan(folha, conteudo);
      return;
    case 'fechamento_consumo':
      desenharFechamento(folha, conteudo);
  }
}

function descreverDocumento(documento: PDFDocument, relatorio: RelatorioDaEntrega): void {
  const { versao, geradoEm } = relatorio;
  const identidade = identidadeDoDocumento(versao.conteudo);
  documento.setTitle(`${versao.fazenda.nome} · ${identidade.titulo} · versão ${String(versao.numero)}`);
  documento.setAuthor(versao.publicacao.publicadaPor);
  documento.setCreator(PRODUTOR);
  documento.setProducer(PRODUTOR);
  documento.setCreationDate(new Date(geradoEm));
  documento.setModificationDate(new Date(geradoEm));
}

export async function gerarPdfDaEntrega(relatorio: RelatorioDaEntrega): Promise<Uint8Array> {
  const documento = await PDFDocument.create({ updateMetadata: false });
  descreverDocumento(documento, relatorio);
  const folha = await abrirFolha(documento);
  desenharCapa(folha, relatorio);
  const identidade = identidadeDoDocumento(relatorio.versao.conteudo);
  folha.aoAbrirPagina((aberta) => {
    escreverCabecalhoDoConteudo(aberta, {
      esquerda: `${relatorio.versao.fazenda.nome} · ${identidade.titulo} · ${identidade.subtitulo}`,
      direita: `1 · ${identidade.secao.split(' · ')[0] ?? identidade.titulo}`,
    });
  });
  folha.novaPagina();
  desenharConteudo(folha, relatorio.versao.conteudo);
  escreverRodapes(folha, relatorio);
  return documento.save({ useObjectStreams: false });
}

export const geradorDoPdfDaEntrega = { gerar: gerarPdfDaEntrega } satisfies GeradorDoPdfDaEntrega;
