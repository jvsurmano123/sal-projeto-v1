import { falha, sucesso, type DocumentoVersionado, type RecomendacaoDaLotacao } from '@central/dominio';
import type { Leitura } from '@central/aplicacao';
import type { ClienteSupabase } from './clienteSupabase';
import {
  COLUNAS_DA_RECOMENDACAO_DA_LOTACAO,
  COLUNAS_DO_DOCUMENTO,
  documentoVersionadoDasLinhas,
  recomendacoesDasLinhas,
  type LinhaDaVersaoDoDocumento,
} from './linhasDosDocumentos';
import { falhaDaConsulta, lerResposta } from './respostaDaLeitura';

export type DocumentoDoAno = { readonly fazendaId: string; readonly ano: number };

type TipoDeDocumento = 'carga_suporte';

type LeitorDeConteudos<C> = (
  cliente: ClienteSupabase,
  versaoIds: ReadonlyArray<string>,
) => Leitura<ReadonlyMap<string, C>>;

async function lerVersoes(
  cliente: ClienteSupabase,
  tipo: TipoDeDocumento,
  { fazendaId, ano }: DocumentoDoAno,
): Leitura<ReadonlyArray<LinhaDaVersaoDoDocumento>> {
  const { data, error, status } = await cliente
    .from('documento')
    .select(COLUNAS_DO_DOCUMENTO)
    .eq('fazenda_id', fazendaId)
    .eq('tipo', tipo)
    .eq('ano', ano)
    .maybeSingle();
  if (error !== null) return falha(falhaDaConsulta(status));
  return sucesso(data?.documento_versao ?? []);
}

async function lerDocumentoVersionado<C>(
  cliente: ClienteSupabase,
  pedido: DocumentoDoAno & { readonly tipo: TipoDeDocumento },
  lerConteudos: LeitorDeConteudos<C>,
): Leitura<DocumentoVersionado<C> | undefined> {
  const versoes = await lerVersoes(cliente, pedido.tipo, pedido);
  if (!versoes.ok) return versoes;
  const conteudos = await lerConteudos(
    cliente,
    versoes.valor.map((versao) => versao.id),
  );
  if (!conteudos.ok) return conteudos;
  const documento = documentoVersionadoDasLinhas(versoes.valor, conteudos.valor);
  return documento.ok ? documento : falha({ codigo: 'falha_no_servidor' });
}

const lerRecomendacoesDaLotacao: LeitorDeConteudos<RecomendacaoDaLotacao> = async (cliente, versaoIds) =>
  lerResposta(
    await cliente
      .from('carga_suporte_recomendacao')
      .select(COLUNAS_DA_RECOMENDACAO_DA_LOTACAO)
      .in('documento_versao_id', [...versaoIds]),
    (linhas) => sucesso(recomendacoesDasLinhas(versaoIds, linhas)),
  );

export function criarLeitorDeDocumentosSupabase(cliente: ClienteSupabase) {
  return {
    lerRecomendacoesDaLotacao: (documento: DocumentoDoAno) =>
      lerDocumentoVersionado(cliente, { ...documento, tipo: 'carga_suporte' }, lerRecomendacoesDaLotacao),
  };
}
