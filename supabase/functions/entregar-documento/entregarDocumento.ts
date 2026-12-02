import type { DocumentoEntregue, ModoDoPedido } from '@central/aplicacao';
import {
  esquemaDeEntregarDocumento,
  type DocumentoEntregueNaResposta,
  type EntregarDocumento,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDasEntregas } from '../_compartilhado/entregasDeDocumentos.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

const TAMANHO_DO_BLOCO = 0x8000;

export function paraBase64(bytes: Uint8Array): string {
  let binario = '';
  for (let inicio = 0; inicio < bytes.length; inicio += TAMANHO_DO_BLOCO) {
    binario += String.fromCharCode(...bytes.subarray(inicio, inicio + TAMANHO_DO_BLOCO));
  }
  return btoa(binario);
}

function respostaDaEntrega(entregue: DocumentoEntregue): DocumentoEntregueNaResposta {
  if (entregue.modo === 'previa') return { modo: 'previa', pdfEmBase64: paraBase64(entregue.pdf) };
  const { entrega } = entregue;
  return {
    modo: 'entrega',
    entregaId: entrega.id,
    caminho: entrega.arquivo.caminho,
    sha256: entrega.arquivo.sha256,
    bytes: entrega.arquivo.bytes,
    entregueEm: new Date(entrega.entregueEm).toISOString(),
  };
}

function chaveDaEntrada(entrada: EntregarDocumento) {
  const ano = entrada.tipo === 'carga_suporte' ? null : entrada.ano;
  return { fazendaId: entrada.fazendaId, tipo: entrada.tipo, ano, numero: entrada.versao };
}

function modoDaEntrada(entrada: EntregarDocumento): ModoDoPedido | undefined {
  if (entrada.modo === 'previa') return { modo: 'previa' };
  return entrada.entregaId === null ? undefined : { modo: 'entrega', entregaId: entrada.entregaId };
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
      const entregue = await servidor.entregarDocumento({
        usuario: autor,
        documento: chaveDaEntrada(entrada),
        comentario: entrada.comentario,
        ...modo,
      });
      if (!entregue.ok) return falha(falhaDoCasoDeUso(entregue.erro));
      if (entregue.valor.modo === 'entrega') {
        log
          .com({ fazendaId: entrada.fazendaId })
          .informar(`${entrada.tipo} versão ${String(entrada.versao)} entregue em PDF`);
      }
      return sucesso(respostaDaEntrega(entregue.valor));
    },
  };
}
