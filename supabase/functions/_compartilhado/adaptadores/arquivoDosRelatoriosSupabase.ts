import type {
  ArquivoDaEntrega,
  ArquivoDosRelatorios,
  EntregaDoRelatorio,
  EntregaDoRelatorioNova,
} from '@central/aplicacao';
import { esquemaDaEntregaDoRelatorio } from '@central/contratos';
import { ErroInterno, paraInstante } from '@central/dominio';
import {
  BUCKET_DAS_ENTREGAS,
  caminhoDaEntrega,
  guardarPdf,
  resumoSha256,
  type Bucket,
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

type Destino = { readonly cliente: ClienteDoServidor; readonly bucket: Bucket };

function parametrosDaEntrega(entrega: EntregaDoRelatorioNova, arquivo: ArquivoDaEntrega) {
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
    ...(entrega.comentario === null ? {} : { p_comentario: entrega.comentario }),
  };
}

async function registrarEntregaDoRelatorio(
  { cliente, bucket }: Destino,
  entrega: EntregaDoRelatorioNova,
  pdf: Uint8Array,
): Promise<EntregaDoRelatorio> {
  const caminho = caminhoDaEntrega(entrega);
  const guardado = await guardarPdf(bucket, caminho, pdf);
  const arquivo = { caminho, sha256: await resumoSha256(guardado.pdf), bytes: guardado.pdf.length };
  const gravado = await cliente.rpc('entregar_relatorio_da_visita', parametrosDaEntrega(entrega, arquivo));
  if (gravado.error !== null) {
    if (guardado.origem === 'enviado_agora') await bucket.remove([caminho]);
    throw new ErroInterno(`falha ao registrar a entrega do relatório: ${gravado.error.code}`);
  }
  const registrada = lerEntregaDoRelatorio(gravado.data);
  if (registrada.id !== entrega.id && guardado.origem === 'enviado_agora') await bucket.remove([caminho]);
  return registrada;
}

export function criarArquivoDosRelatoriosSupabase(cliente: ClienteDoServidor): ArquivoDosRelatorios {
  const destino = { cliente, bucket: cliente.storage.from(BUCKET_DAS_ENTREGAS) };
  return {
    ultima: async (visitaId) => {
      const lida = await cliente.rpc('ultima_entrega_do_relatorio', { p_visita_id: visitaId });
      if (lida.error !== null) throw new ErroInterno(`falha ao ler a última entrega do relatório: ${lida.error.code}`);
      return lida.data === null ? undefined : lerEntregaDoRelatorio(lida.data);
    },
    resumir: resumoSha256,
    registrar: (entrega, pdf) => registrarEntregaDoRelatorio(destino, entrega, pdf),
  };
}
