import type { DocumentoDeDespesasGerado } from '@central/contratos';
import type { GeradorDeId } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { resumoSha256 } from './arquivoDeEntregasSupabase.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export const BUCKET_DOS_DOCUMENTOS = 'despesa-documentos';

export type PedidoDeDocumento = {
  readonly tipo: 'reembolso' | 'extrato';
  readonly competencia: string;
  readonly clienteId: string | null;
  readonly consultorId: string | null;
  readonly geradoPor: string;
  readonly pdf: Uint8Array;
};

export type DocumentoAssinado = {
  readonly documentoId: string;
  readonly caminho: string;
  readonly urlAssinada: string;
};

export type FalhaDoDocumento = { readonly codigo: string };

const TIPO_DO_PDF = 'application/pdf';
const VALIDADE_DA_URL_EM_SEGUNDOS = 3600;
const TAMANHO_DO_MES = 7;

async function subirPdf(cliente: ClienteDoServidor, caminho: string, pdf: Uint8Array): Promise<boolean> {
  const enviado = await cliente.storage
    .from(BUCKET_DOS_DOCUMENTOS)
    .upload(caminho, pdf, { contentType: TIPO_DO_PDF, upsert: false });
  return enviado.error === null;
}

async function registrarDocumento(
  cliente: ClienteDoServidor,
  registro: {
    readonly documentoId: string;
    readonly caminho: string;
    readonly sha256: string;
    readonly pedido: PedidoDeDocumento;
  },
): Promise<boolean> {
  const { pedido } = registro;
  const { error } = await cliente.from('despesa_documento').insert({
    id: registro.documentoId,
    tipo: pedido.tipo,
    competencia: pedido.competencia,
    cliente_id: pedido.clienteId,
    consultor_id: pedido.consultorId,
    caminho: registro.caminho,
    sha256: registro.sha256,
    bytes: pedido.pdf.length,
    gerado_por: pedido.geradoPor,
  });
  return error === null;
}

export async function subirDocumentoDeDespesas(
  cliente: ClienteDoServidor,
  ids: GeradorDeId,
  pedido: PedidoDeDocumento,
): Promise<Resultado<DocumentoDeDespesasGerado, FalhaDoDocumento>> {
  const documentoId = ids.gerar();
  const dono = pedido.clienteId ?? pedido.consultorId ?? documentoId;
  const caminho = `${pedido.tipo}/${dono}/${pedido.competencia.slice(0, TAMANHO_DO_MES)}-${documentoId}.pdf`;
  if (!(await subirPdf(cliente, caminho, pedido.pdf))) return falha({ codigo: 'falha_no_servidor' });
  const sha256 = await resumoSha256(pedido.pdf);
  const gravado = await registrarDocumento(cliente, { documentoId, caminho, sha256, pedido });
  if (!gravado) return falha({ codigo: 'falha_no_servidor' });
  return sucesso({ documentoId, caminho, sha256, bytes: pedido.pdf.length, competencia: pedido.competencia });
}

export async function lerDocumentoDoExtrato(
  cliente: ClienteDoServidor,
  entrada: { readonly clienteId: string; readonly competencia: string },
): Promise<Resultado<DocumentoAssinado | null, FalhaDoDocumento>> {
  const { data, error } = await cliente
    .from('despesa_documento')
    .select('id, caminho')
    .eq('tipo', 'extrato')
    .eq('cliente_id', entrada.clienteId)
    .eq('competencia', entrada.competencia)
    .order('gerado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error !== null) return falha({ codigo: 'falha_no_servidor' });
  if (data === null) return sucesso(null);
  const assinada = await cliente.storage
    .from(BUCKET_DOS_DOCUMENTOS)
    .createSignedUrl(data.caminho, VALIDADE_DA_URL_EM_SEGUNDOS);
  if (assinada.error !== null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso({ documentoId: data.id, caminho: data.caminho, urlAssinada: assinada.data.signedUrl });
}
