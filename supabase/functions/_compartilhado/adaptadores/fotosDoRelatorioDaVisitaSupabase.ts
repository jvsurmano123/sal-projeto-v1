import {
  caminhoDaFotoDoRelatorio,
  type ChaveDaVisitaParaEntrega,
  type CofreDasFotosDoRelatorio,
  type FotoAberta,
  type FotoParaAbrir,
  type FotosDoRelatorio,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { jaExiste, type Bucket } from './arquivoDeEntregasSupabase.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { BUCKET_DAS_FOTOS } from './fotosDoCampoSupabase.ts';

export const BUCKET_DAS_FOTOS_DO_RELATORIO = 'relatorio-fotos';

const TIPO_DO_JPEG = 'image/jpeg';

type Buckets = { readonly reduzidas: Bucket; readonly originais: Bucket };

async function baixar(bucket: Bucket, caminho: string): Promise<Uint8Array | null> {
  const { data, error } = await bucket.download(caminho);
  return error === null ? new Uint8Array(await data.arrayBuffer()) : null;
}

async function abrirFoto(
  { reduzidas, originais }: Buckets,
  chave: ChaveDaVisitaParaEntrega,
  { id, caminho }: FotoParaAbrir,
): Promise<ReadonlyArray<FotoAberta>> {
  const reduzida = await baixar(reduzidas, caminhoDaFotoDoRelatorio(chave, { fotoId: id }));
  if (reduzida !== null) return [{ id, jpeg: reduzida, origem: 'reduzida' }];
  const original = await baixar(originais, caminho);
  return original === null ? [] : [{ id, jpeg: original, origem: 'original' }];
}

export function criarFotosDoRelatorioSupabase(cliente: ClienteDoServidor): FotosDoRelatorio & CofreDasFotosDoRelatorio {
  const buckets = {
    reduzidas: cliente.storage.from(BUCKET_DAS_FOTOS_DO_RELATORIO),
    originais: cliente.storage.from(BUCKET_DAS_FOTOS),
  };
  return {
    abrir: async (chave, fotos) => {
      const abertas = await Promise.all(fotos.map((foto) => abrirFoto(buckets, chave, foto)));
      return abertas.flat();
    },
    guardar: async (caminho, jpeg) => {
      const { error } = await buckets.reduzidas.upload(caminho, jpeg, { contentType: TIPO_DO_JPEG, upsert: false });
      if (error === null) return sucesso('primeira_vez');
      return jaExiste(error) ? sucesso('ja_guardada') : falha({ codigo: 'falha_no_servidor' });
    },
  };
}
