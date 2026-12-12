import type { CanalDaGestao, FalhaDoPedidoDeGestao } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';

const BUCKET_DOS_CONTRATOS = 'contrato';
const TAMANHO_DO_PEDACO = 0x8000;

export function base64DoPdf(pdf: Uint8Array): string {
  let binario = '';
  for (let inicio = 0; inicio < pdf.length; inicio += TAMANHO_DO_PEDACO) {
    binario += String.fromCharCode(...pdf.subarray(inicio, inicio + TAMANHO_DO_PEDACO));
  }
  return btoa(binario);
}

export function criarPdfDoContratoSupabase(
  cliente: ClienteSupabase,
  falhaDaChamada: (erro: unknown) => Promise<FalhaDoPedidoDeGestao>,
): Required<Pick<CanalDaGestao, 'enviarPdfDoContrato' | 'baixarPdfDoContrato'>> {
  return {
    enviarPdfDoContrato: async ({ id, contratoId, pdf }) => {
      const chamada = await cliente.functions.invoke<unknown>('guardar-pdf-do-contrato', {
        body: { id, contratoId, pdfBase64: base64DoPdf(pdf) },
      });
      return chamada.error === null ? sucesso(null) : falha(await falhaDaChamada(chamada.error));
    },
    baixarPdfDoContrato: async (caminho) => {
      const { data: arquivo, error: erro } = await cliente.storage.from(BUCKET_DOS_CONTRATOS).download(caminho);
      if (erro !== null) return falha({ codigo: 'falha_no_servidor' });
      return sucesso(new Uint8Array(await arquivo.arrayBuffer()));
    },
  };
}
