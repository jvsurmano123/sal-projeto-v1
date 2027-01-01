import type { DocumentoEntregue, EntregaRegistrada, ModoDoPedido, RelatorioDaVisitaEntregue } from '@central/aplicacao';
import {
  esquemaDeEntregarDocumento,
  type DocumentoEntregueNaResposta,
  type EntregarDocumento,
} from '@central/contratos';
import { falha, sucesso, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { ServidorDasEntregas } from '../_compartilhado/entregasDeDocumentos.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

const TAMANHO_DO_BLOCO = 0x8000;

type PedidoDoRelatorio = Extract<EntregarDocumento, { tipo: 'relatorio_visita' }>;
type PedidoDaVersao = Exclude<EntregarDocumento, { tipo: 'relatorio_visita' }>;
type Respondido = Resultado<DocumentoEntregueNaResposta, FalhaNaFuncao>;

export function paraBase64(bytes: Uint8Array): string {
  let binario = '';
  for (let inicio = 0; inicio < bytes.length; inicio += TAMANHO_DO_BLOCO) {
    binario += String.fromCharCode(...bytes.subarray(inicio, inicio + TAMANHO_DO_BLOCO));
  }
  return btoa(binario);
}

function respostaDaEntregaRegistrada(entrega: EntregaRegistrada): DocumentoEntregueNaResposta {
  return {
    modo: 'entrega',
    entregaId: entrega.id,
    caminho: entrega.arquivo.caminho,
    sha256: entrega.arquivo.sha256,
    bytes: entrega.arquivo.bytes,
    entregueEm: new Date(entrega.entregueEm).toISOString(),
  };
}

function respostaDaEntrega(entregue: DocumentoEntregue | RelatorioDaVisitaEntregue): DocumentoEntregueNaResposta {
  if (entregue.modo === 'previa') return { modo: 'previa', pdfEmBase64: paraBase64(entregue.pdf) };
  return respostaDaEntregaRegistrada(entregue.entrega);
}

function chaveDaEntrada(entrada: PedidoDaVersao) {
  const ano = entrada.tipo === 'carga_suporte' ? null : entrada.ano;
  return { fazendaId: entrada.fazendaId, tipo: entrada.tipo, ano, numero: entrada.versao };
}

function modoDaEntrada(entrada: EntregarDocumento): ModoDoPedido | undefined {
  if (entrada.modo === 'previa') return { modo: 'previa' };
  return entrada.entregaId === null ? undefined : { modo: 'entrega', entregaId: entrada.entregaId };
}

type Pedido<E> = { readonly entrada: E; readonly usuario: UsuarioParaAutorizar; readonly modo: ModoDoPedido };

async function entregarRelatorio(
  servidor: ServidorDasEntregas,
  pedido: Pedido<PedidoDoRelatorio>,
): Promise<Respondido> {
  const { entrada } = pedido;
  const entregue = await servidor.entregarRelatorioDaVisita({
    usuario: pedido.usuario,
    visita: { fazendaId: entrada.fazendaId, visitaId: entrada.visitaId },
    comentario: entrada.comentario,
    ...(entrada.conferido === undefined ? {} : { conferido: entrada.conferido }),
    ...pedido.modo,
  });
  return entregue.ok ? sucesso(respostaDaEntrega(entregue.valor)) : falha(falhaDoCasoDeUso(entregue.erro));
}

async function entregarVersao(servidor: ServidorDasEntregas, pedido: Pedido<PedidoDaVersao>): Promise<Respondido> {
  const entregue = await servidor.entregarDocumento({
    usuario: pedido.usuario,
    documento: chaveDaEntrada(pedido.entrada),
    comentario: pedido.entrada.comentario,
    ...pedido.modo,
  });
  return entregue.ok ? sucesso(respostaDaEntrega(entregue.valor)) : falha(falhaDoCasoDeUso(entregue.erro));
}

function descricaoDaEntrega(entrada: EntregarDocumento): string {
  if (entrada.tipo === 'relatorio_visita') return `relatório da visita ${entrada.visitaId} entregue em PDF`;
  return `${entrada.tipo} versão ${String(entrada.versao)} entregue em PDF`;
}

export function definirEntregarDocumento(
  servidor: ServidorDasEntregas,
): DefinicaoDaFuncao<EntregarDocumento, DocumentoEntregueNaResposta> {
  return {
    nome: 'entregar-documento',
    entrada: esquemaDeEntregarDocumento,
    executar: async (entrada, { usuario, log }) => {
      const modo = modoDaEntrada(entrada);
      if (modo === undefined) {
        return falha(falhaNaFuncao('entrada_invalida', { codigo: 'campo_invalido', campo: 'entregaId' }));
      }
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const respondido =
        entrada.tipo === 'relatorio_visita'
          ? await entregarRelatorio(servidor, { entrada, usuario: autor, modo })
          : await entregarVersao(servidor, { entrada, usuario: autor, modo });
      if (respondido.ok && respondido.valor.modo === 'entrega') {
        log.com({ fazendaId: entrada.fazendaId }).informar(descricaoDaEntrega(entrada));
      }
      return respondido;
    },
  };
}
