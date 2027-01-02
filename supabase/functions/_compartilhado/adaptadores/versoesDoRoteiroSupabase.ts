import type { Leitura } from '@central/aplicacao';
import { esquemaDosRoteirosPublicados } from '@central/contratos';
import { falha, sucesso, type RoteiroPublicado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export async function lerRoteirosPublicados(cliente: ClienteDoServidor): Leitura<ReadonlyArray<RoteiroPublicado>> {
  const [versoes, documentos] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select('id, numero, publicado_em, vigente_desde')
      .eq('tipo', 'roteiro_visita')
      .eq('estado', 'publicada'),
    cliente.from('padrao_documento').select('padrao_versao_id, conteudo').eq('padrao_tipo', 'roteiro_visita'),
  ]);
  if (versoes.error !== null) return falha(falhaDoSupabase(versoes.status));
  if (documentos.error !== null) return falha(falhaDoSupabase(documentos.status));
  const conteudos = new Map(documentos.data.map((documento) => [documento.padrao_versao_id, documento.conteudo]));
  const linhas = versoes.data.map((versao) => ({
    versaoId: versao.id,
    numero: versao.numero,
    publicadoEm: versao.publicado_em,
    vigenteDesde: versao.vigente_desde,
    conteudo: conteudos.get(versao.id),
  }));
  return sucesso(esquemaDosRoteirosPublicados.parse(linhas));
}
