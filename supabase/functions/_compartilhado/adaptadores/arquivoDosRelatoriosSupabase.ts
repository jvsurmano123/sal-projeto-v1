import type {
  ArquivoDaEntrega,
  ArquivoDosRelatoriosMontados,
  EntregaDesatualizada,
  EntregaDoRelatorio,
  EntregaDoRelatorioMontado,
} from '@central/aplicacao';
import { esquemaDaEntregaDoRelatorio } from '@central/contratos';
import { ErroInterno, falha, paraInstante, sucesso, type Resultado } from '@central/dominio';
import {
  BUCKET_DAS_ENTREGAS,
  caminhoDaEntrega,
  guardarPdf,
  resumoSha256,
  type Bucket,
  type PdfGuardado,
} from './arquivoDeEntregasSupabase.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

function lerEntregaDoRelatorio(linha: unknown): EntregaDoRelatorio {
  const lida = esquemaDaEntregaDoRelatorio.safeParse(linha);
  if (!lida.success) throw new ErroInterno('entrega do relatório fora do formato');
  const { data } = lida;
  return {
    id: data.id,
    fazendaId: data.fazenda_id,
    documentoId: data.documento_id,
    documentoVersaoId: data.documento_versao_id,
    numero: data.numero,
    entreguePor: data.entregue_por,
    entregueEm: paraInstante(Date.parse(data.entregue_em)),
    comentario: data.comentario_consultor,
    arquivo: { caminho: data.arquivo_caminho, sha256: data.arquivo_sha256, bytes: data.arquivo_bytes },
  };
}

const OUTRA_ENTREGA_NO_MEIO = '40001';
const CODIGO_DO_BANCO = /^[0-9A-Z]{5}$/;

type Destino = { readonly cliente: ClienteDoServidor; readonly bucket: Bucket };

function parametrosDaEntrega(entrega: EntregaDoRelatorioMontado, arquivo: ArquivoDaEntrega) {
  return {
    p_entrega_id: entrega.id,
    p_visita_id: entrega.visitaId,
    p_documento_id: entrega.documentoId,
    p_versao_id: entrega.documentoVersaoId,
    p_numero: entrega.numero,
    p_arquivo_caminho: arquivo.caminho,
    p_arquivo_sha256: arquivo.sha256,
    p_arquivo_bytes: arquivo.bytes,
    p_autor_id: entrega.entreguePor,
    p_entregue_em: new Date(entrega.entregueEm).toISOString(),
    p_relatorio: { ...entrega.relatorio, combinamos: entrega.relatorio.combinamos.map((acao) => ({ ...acao })) },
    ...(entrega.comentario === null ? {} : { p_comentario: entrega.comentario }),
  };
}

type Tentativa = { readonly entrega: EntregaDoRelatorioMontado; readonly guardado: PdfGuardado };

async function guardarNoCaminhoDela(
  { cliente, bucket }: Destino,
  entrega: EntregaDoRelatorioMontado,
  pdf: Uint8Array,
): Promise<Tentativa> {
  const guardado = await guardarPdf(bucket, caminhoDaEntrega(entrega), pdf);
  if (guardado.origem === 'enviado_agora') return { entrega, guardado };
  const gravada = await cliente.from('entrega').select('id').eq('id', entrega.id).maybeSingle();
  if (gravada.error !== null) throw new ErroInterno(`falha ao procurar a entrega: ${gravada.error.code}`);
  if (gravada.data !== null) return { entrega, guardado };
  const propria = { ...entrega, id: entrega.documentoVersaoId };
  return { entrega: propria, guardado: await guardarPdf(bucket, caminhoDaEntrega(propria), pdf) };
}

async function registrarEntregaDoRelatorio(
  destino: Destino,
  pedida: EntregaDoRelatorioMontado,
  pdf: Uint8Array,
): Promise<Resultado<EntregaDoRelatorio, EntregaDesatualizada>> {
  const { cliente, bucket } = destino;
  const { entrega, guardado } = await guardarNoCaminhoDela(destino, pedida, pdf);
  const caminho = caminhoDaEntrega(entrega);
  const arquivo = { caminho, sha256: await resumoSha256(guardado.pdf), bytes: guardado.pdf.length };
  const gravado = await cliente.rpc('entregar_relatorio_montado_da_visita', parametrosDaEntrega(entrega, arquivo));
  if (gravado.error !== null) {
    const recusadaPeloBanco = CODIGO_DO_BANCO.test(gravado.error.code);
    if (guardado.origem === 'enviado_agora' && recusadaPeloBanco) await bucket.remove([caminho]);
    if (gravado.error.code === OUTRA_ENTREGA_NO_MEIO) return falha({ codigo: 'registro_desatualizado' });
    throw new ErroInterno(`falha ao registrar a entrega do relatório: ${gravado.error.code}`);
  }
  const registrada = lerEntregaDoRelatorio(gravado.data);
  if (registrada.id !== entrega.id && guardado.origem === 'enviado_agora') await bucket.remove([caminho]);
  return sucesso(registrada);
}

export function criarArquivoDosRelatoriosSupabase(cliente: ClienteDoServidor): ArquivoDosRelatoriosMontados {
  const destino = { cliente, bucket: cliente.storage.from(BUCKET_DAS_ENTREGAS) };
  return {
    ultima: async (visitaId) => {
      const lida = await cliente.rpc('ultima_entrega_do_relatorio', { p_visita_id: visitaId });
      if (lida.error !== null) throw new ErroInterno(`falha ao ler a última entrega do relatório: ${lida.error.code}`);
      return lida.data === null ? undefined : lerEntregaDoRelatorio(lida.data);
    },
    registrar: (entrega, pdf) => registrarEntregaDoRelatorio(destino, entrega, pdf),
  };
}
