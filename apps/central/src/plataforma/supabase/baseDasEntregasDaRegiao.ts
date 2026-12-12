import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Falha = { readonly codigo: string };

export type PedidoDaEntregaComDocumento = {
  readonly id: string;
  readonly aprovacao_do_documento_id: string | null;
};

export type LinhasDaBaseDasEntregas = {
  readonly aprovacoes: ReadonlyArray<{ readonly id: string; readonly documento_versao_id: string }>;
  readonly versoes: ReadonlyArray<{ readonly id: string; readonly documento_id: string; readonly numero: number }>;
  readonly documentos: ReadonlyArray<{ readonly id: string; readonly versao_publicada_id: string | null }>;
};

export type BaseDaEntregaDaRegiao = { readonly baseadoEm: string };

const SEM_LINHAS: LinhasDaBaseDasEntregas = { aprovacoes: [], versoes: [], documentos: [] };

function baseDoPedido(linhas: LinhasDaBaseDasEntregas, aprovacaoId: string): BaseDaEntregaDaRegiao | undefined {
  const aprovacao = linhas.aprovacoes.find(({ id }) => id === aprovacaoId);
  const versao = linhas.versoes.find(({ id }) => id === aprovacao?.documento_versao_id);
  const documento = linhas.documentos.find(({ id }) => id === versao?.documento_id);
  if (documento === undefined) return undefined;
  if (documento.versao_publicada_id === null) return { baseadoEm: 'primeira versão' };
  const publicada = linhas.versoes.find(({ id }) => id === documento.versao_publicada_id);
  return publicada === undefined ? undefined : { baseadoEm: `v${String(publicada.numero)}` };
}

export function basesDasEntregasDaRegiao(
  pedidos: ReadonlyArray<PedidoDaEntregaComDocumento>,
  linhas: LinhasDaBaseDasEntregas,
): ReadonlyMap<string, BaseDaEntregaDaRegiao> {
  const bases = new Map<string, BaseDaEntregaDaRegiao>();
  for (const pedido of pedidos) {
    if (pedido.aprovacao_do_documento_id === null) continue;
    const base = baseDoPedido(linhas, pedido.aprovacao_do_documento_id);
    if (base !== undefined) bases.set(pedido.id, base);
  }
  return bases;
}

type Consulta<T> = PromiseLike<{
  readonly data: ReadonlyArray<T> | null;
  readonly error: unknown;
  readonly status: number;
}>;

async function todas<T>(consulta: Consulta<T>): Promise<Resultado<ReadonlyArray<T>, Falha>> {
  const resposta = await consulta;
  return resposta.error === null ? sucesso(resposta.data ?? []) : falha(falhaDaConsulta(resposta.status));
}

function unicos(ids: ReadonlyArray<string | null | undefined>): Array<string> {
  return [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
}

export async function lerLinhasDaBaseDasEntregas(
  cliente: ClienteSupabase,
  pedidos: ReadonlyArray<PedidoDaEntregaComDocumento>,
): Promise<Resultado<LinhasDaBaseDasEntregas, Falha>> {
  const idsDasAprovacoes = unicos(pedidos.map(({ aprovacao_do_documento_id }) => aprovacao_do_documento_id));
  if (idsDasAprovacoes.length === 0) return sucesso(SEM_LINHAS);
  const aprovacoes = await todas(
    cliente.from('aprovacao_do_documento').select('id, documento_versao_id').in('id', idsDasAprovacoes),
  );
  if (!aprovacoes.ok) return aprovacoes;
  const versoes = await todas(
    cliente
      .from('documento_versao')
      .select('id, documento_id, numero')
      .in('id', unicos(aprovacoes.valor.map(({ documento_versao_id }) => documento_versao_id))),
  );
  if (!versoes.ok) return versoes;
  const documentos = await todas(
    cliente
      .from('documento')
      .select('id, versao_publicada_id')
      .in('id', unicos(versoes.valor.map(({ documento_id }) => documento_id))),
  );
  if (!documentos.ok) return documentos;
  const publicadas = await todas(
    cliente
      .from('documento_versao')
      .select('id, documento_id, numero')
      .in('id', unicos(documentos.valor.map(({ versao_publicada_id }) => versao_publicada_id))),
  );
  if (!publicadas.ok) return publicadas;
  return sucesso({
    aprovacoes: aprovacoes.valor,
    versoes: [...versoes.valor, ...publicadas.valor],
    documentos: documentos.valor,
  });
}
