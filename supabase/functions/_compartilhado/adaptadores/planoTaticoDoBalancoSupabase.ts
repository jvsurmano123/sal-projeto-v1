import { entradasPublicadasDoPlanoTatico, type LeitorDoPlanoTaticoDoBalanco } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export function criarLeitorDoPlanoTaticoDoBalancoSupabase(cliente: ClienteDoServidor): LeitorDoPlanoTaticoDoBalanco {
  return async (fazendaId, anoDaSafra) => {
    const documentos = await cliente
      .from('documento')
      .select('versao_publicada_id')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'plano_tatico')
      .eq('ano', anoDaSafra);
    if (documentos.error !== null) return falha(falhaDoSupabase(documentos.status));
    const versoes = documentos.data.flatMap((documento) =>
      documento.versao_publicada_id === null ? [] : [documento.versao_publicada_id],
    );
    if (versoes.length === 0) return sucesso([]);
    const publicadas = await cliente.from('documento_versao').select('entrada').in('id', versoes);
    if (publicadas.error !== null) return falha(falhaDoSupabase(publicadas.status));
    return sucesso(publicadas.data.flatMap((versao) => entradasPublicadasDoPlanoTatico(versao.entrada)));
  };
}
