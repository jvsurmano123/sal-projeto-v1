import type { ArquivoDeEntregas, EntregaNova, EntregaRegistrada } from '@central/aplicacao';
import { esquemaDaEntregaRegistrada, type LinhaDaEntregaRegistrada } from '@central/contratos';
import { ErroInterno, paraInstante } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export const BUCKET_DAS_ENTREGAS = 'entrega';

export const TIPO_DO_PDF = 'application/pdf';
const ALGORITMO = 'SHA-256';
const BASE_HEXADECIMAL = 16;
const JA_EXISTE = '409';

export type Bucket = ReturnType<ClienteDoServidor['storage']['from']>;

export type PdfGuardado = { readonly pdf: Uint8Array; readonly origem: 'enviado_agora' | 'ja_estava_guardado' };

export function caminhoDaEntrega(entrega: Pick<EntregaNova, 'fazendaId' | 'id'>): string {
  return `${entrega.fazendaId}/${entrega.id}.pdf`;
}

export async function resumoSha256(pdf: Uint8Array): Promise<string> {
  const resumo = new Uint8Array(await crypto.subtle.digest(ALGORITMO, pdf));
  return [...resumo].map((byte) => byte.toString(BASE_HEXADECIMAL).padStart(2, '0')).join('');
}

export function jaExiste(erro: object): boolean {
  return String(Reflect.get(erro, 'statusCode')) === JA_EXISTE || String(Reflect.get(erro, 'status')) === JA_EXISTE;
}

export async function guardarPdf(bucket: Bucket, caminho: string, pdf: Uint8Array): Promise<PdfGuardado> {
  const enviado = await bucket.upload(caminho, pdf, { contentType: TIPO_DO_PDF, upsert: false });
  if (enviado.error === null) return { pdf, origem: 'enviado_agora' };
  if (!jaExiste(enviado.error)) throw new ErroInterno(`falha ao guardar o PDF da entrega: ${enviado.error.message}`);
  const guardado = await bucket.download(caminho);
  if (guardado.error !== null) throw new ErroInterno('falha ao ler o PDF já guardado da entrega');
  return { pdf: new Uint8Array(await guardado.data.arrayBuffer()), origem: 'ja_estava_guardado' };
}

function entregaDaLinha(linha: LinhaDaEntregaRegistrada): EntregaRegistrada {
  return {
    id: linha.id,
    fazendaId: linha.fazenda_id,
    documentoVersaoId: linha.documento_versao_id,
    entreguePor: linha.entregue_por,
    entregueEm: paraInstante(Date.parse(linha.entregue_em)),
    comentario: linha.comentario_consultor,
    arquivo: { caminho: linha.arquivo_caminho, sha256: linha.arquivo_sha256, bytes: linha.arquivo_bytes },
  };
}

function lerLinha(linha: unknown): EntregaRegistrada {
  const lida = esquemaDaEntregaRegistrada.safeParse(linha);
  if (!lida.success) throw new ErroInterno('entrega registrada fora do formato');
  return entregaDaLinha(lida.data);
}

async function buscarEntrega(cliente: ClienteDoServidor, chave: Pick<EntregaNova, 'fazendaId' | 'id'>) {
  const lida = await cliente
    .from('entrega')
    .select(
      'id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por, entregue_em, comentario_consultor',
    )
    .eq('id', chave.id)
    .eq('fazenda_id', chave.fazendaId)
    .maybeSingle();
  if (lida.error !== null) throw new ErroInterno(`falha ao ler a entrega: ${lida.error.code}`);
  return lida.data === null ? undefined : lerLinha(lida.data);
}

export function criarArquivoDeEntregasSupabase(cliente: ClienteDoServidor): ArquivoDeEntregas {
  const bucket = cliente.storage.from(BUCKET_DAS_ENTREGAS);
  return {
    buscar: (chave) => buscarEntrega(cliente, chave),
    registrar: async (entrega, pdf) => {
      const caminho = caminhoDaEntrega(entrega);
      const guardado = await guardarPdf(bucket, caminho, pdf);
      const gravado = await cliente.rpc('registrar_entrega', {
        p_id: entrega.id,
        p_fazenda_id: entrega.fazendaId,
        p_documento_versao_id: entrega.documentoVersaoId,
        p_arquivo_caminho: caminho,
        p_arquivo_sha256: await resumoSha256(guardado.pdf),
        p_arquivo_bytes: guardado.pdf.length,
        p_autor_id: entrega.entreguePor,
        p_entregue_em: new Date(entrega.entregueEm).toISOString(),
        ...(entrega.comentario === null ? {} : { p_comentario: entrega.comentario }),
      });
      if (gravado.error !== null) {
        if (guardado.origem === 'enviado_agora') await bucket.remove([caminho]);
        throw new ErroInterno(`falha ao registrar a entrega: ${gravado.error.code}`);
      }
      return lerLinha(gravado.data);
    },
  };
}
