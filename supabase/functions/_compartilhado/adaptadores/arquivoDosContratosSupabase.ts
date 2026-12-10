import type { ArquivoDosContratos, ContratoArquivoNovo, FalhaDaGravacaoDaGestao } from '@central/aplicacao';
import { esquemaDaLinhaDoContratoArquivo } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { resumoSha256 } from './arquivoDeEntregasSupabase.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export const BUCKET_DOS_CONTRATOS = 'contrato';

const TIPO_DO_PDF = 'application/pdf';
const JA_EXISTE = '409';
const COLUNAS = 'id, contrato_id, cliente_id, caminho, sha256, bytes, enviado_por, enviado_em';

const FALHA_PELO_CODIGO: Readonly<Partial<Record<string, FalhaDaGravacaoDaGestao>>> = {
  '23505': { codigo: 'chave_reutilizada' },
  '23503': { codigo: 'registro_recusado' },
  '23514': { codigo: 'registro_recusado' },
  '42501': { codigo: 'registro_recusado' },
};

type Bucket = ReturnType<ClienteDoServidor['storage']['from']>;
type PdfGuardado = { readonly pdf: Uint8Array; readonly origem: 'enviado_agora' | 'ja_estava_guardado' };

export function caminhoDoPdfDoContrato(arquivo: Pick<ContratoArquivoNovo, 'clienteId' | 'contratoId' | 'id'>): string {
  return `${arquivo.clienteId}/${arquivo.contratoId}/${arquivo.id}.pdf`;
}

function jaExiste(erro: object): boolean {
  return String(Reflect.get(erro, 'statusCode')) === JA_EXISTE || String(Reflect.get(erro, 'status')) === JA_EXISTE;
}

async function guardarPdf(bucket: Bucket, caminho: string, pdf: Uint8Array): Promise<PdfGuardado | null> {
  const enviado = await bucket.upload(caminho, pdf, { contentType: TIPO_DO_PDF, upsert: false });
  if (enviado.error === null) return { pdf, origem: 'enviado_agora' };
  if (!jaExiste(enviado.error)) return null;
  const guardado = await bucket.download(caminho);
  if (guardado.error !== null) return null;
  return { pdf: new Uint8Array(await guardado.data.arrayBuffer()), origem: 'ja_estava_guardado' };
}

function lerLinha(linha: unknown) {
  const lida = esquemaDaLinhaDoContratoArquivo.safeParse(linha);
  return lida.success ? sucesso(lida.data) : falha({ codigo: 'falha_no_servidor' as const });
}

export function criarArquivoDosContratosSupabase(cliente: ClienteDoServidor): ArquivoDosContratos {
  const bucket = cliente.storage.from(BUCKET_DOS_CONTRATOS);
  return {
    buscar: async (id) => {
      const lida = await cliente.from('contrato_arquivo').select(COLUNAS).eq('id', id).maybeSingle();
      if (lida.error !== null) return falha(falhaDoSupabase(lida.status));
      return lida.data === null ? sucesso(null) : lerLinha(lida.data);
    },
    registrar: async (arquivo, pdf) => {
      const caminho = caminhoDoPdfDoContrato(arquivo);
      const guardado = await guardarPdf(bucket, caminho, pdf);
      if (guardado === null) return falha({ codigo: 'falha_no_servidor' });
      const gravado = await cliente.rpc('registrar_contrato_arquivo', {
        p_id: arquivo.id,
        p_contrato_id: arquivo.contratoId,
        p_caminho: caminho,
        p_sha256: await resumoSha256(guardado.pdf),
        p_bytes: guardado.pdf.length,
        p_autor_id: arquivo.enviadoPor,
      });
      if (gravado.error !== null) {
        if (guardado.origem === 'enviado_agora') await bucket.remove([caminho]);
        return falha(FALHA_PELO_CODIGO[gravado.error.code] ?? falhaDoSupabase(gravado.status));
      }
      return lerLinha(gravado.data);
    },
  };
}
