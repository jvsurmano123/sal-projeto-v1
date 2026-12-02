import type { ArquivoDeEntregas, EntregaNova } from '@central/aplicacao';
import { ErroInterno } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export const BUCKET_DAS_ENTREGAS = 'entrega';

const TIPO_DO_PDF = 'application/pdf';
const ALGORITMO = 'SHA-256';
const BASE_HEXADECIMAL = 16;

export function caminhoDaEntrega(entrega: Pick<EntregaNova, 'fazendaId' | 'id'>): string {
  return `${entrega.fazendaId}/${entrega.id}.pdf`;
}

export async function resumoSha256(pdf: Uint8Array): Promise<string> {
  const resumo = new Uint8Array(await crypto.subtle.digest(ALGORITMO, pdf));
  return [...resumo].map((byte) => byte.toString(BASE_HEXADECIMAL).padStart(2, '0')).join('');
}

export function criarArquivoDeEntregasSupabase(cliente: ClienteDoServidor): ArquivoDeEntregas {
  const bucket = cliente.storage.from(BUCKET_DAS_ENTREGAS);
  return {
    registrar: async (entrega, pdf) => {
      const caminho = caminhoDaEntrega(entrega);
      const arquivo = { caminho, sha256: await resumoSha256(pdf), bytes: pdf.length };
      const enviado = await bucket.upload(caminho, pdf, { contentType: TIPO_DO_PDF, upsert: false });
      if (enviado.error !== null) throw new ErroInterno(`falha ao guardar o PDF da entrega: ${enviado.error.message}`);
      const gravado = await cliente.from('entrega').insert({
        id: entrega.id,
        fazenda_id: entrega.fazendaId,
        documento_versao_id: entrega.documentoVersaoId,
        arquivo_caminho: arquivo.caminho,
        arquivo_sha256: arquivo.sha256,
        arquivo_bytes: arquivo.bytes,
        entregue_por: entrega.entreguePor,
        entregue_em: new Date(entrega.entregueEm).toISOString(),
        comentario_consultor: entrega.comentario,
      });
      if (gravado.error !== null) {
        await bucket.remove([caminho]);
        throw new ErroInterno(`falha ao registrar a entrega: ${gravado.error.code}`);
      }
      return { ...entrega, arquivo };
    },
  };
}
