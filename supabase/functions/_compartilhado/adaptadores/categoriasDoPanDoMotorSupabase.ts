import type { FalhaDeConexao } from '@central/aplicacao';
import { falha, sucesso, type CategoriaSemPlanoNoPan, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

type Pedido = {
  readonly cliente: ClienteDoServidor;
  readonly fazendaId: string;
  readonly ano: number;
  readonly mes: number;
};

async function categoriasDoRebanho(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<ReadonlyArray<string>, FalhaDeConexao>> {
  const lotes = await cliente.from('lote').select('id').eq('fazenda_id', fazendaId).eq('situacao', 'ativo');
  if (lotes.error !== null) return falha(falhaDoSupabase(lotes.status));
  const ids = lotes.data.map((lote) => lote.id);
  if (ids.length === 0) return sucesso([]);
  const composicoes = await cliente.from('lote_composicao').select('categoria_id').in('lote_id', ids).gt('cabecas', 0);
  if (composicoes.error !== null) return falha(falhaDoSupabase(composicoes.status));
  return sucesso([...new Set(composicoes.data.map((linha) => linha.categoria_id))]);
}

async function categoriasComPlano({
  cliente,
  fazendaId,
  ano,
  mes,
}: Pedido): Promise<Resultado<ReadonlySet<string>, FalhaDeConexao>> {
  const documento = await cliente
    .from('documento')
    .select('versao_publicada_id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'pan')
    .eq('ano', ano)
    .not('versao_publicada_id', 'is', null)
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDoSupabase(documento.status));
  const versao = documento.data?.versao_publicada_id;
  if (versao === null || versao === undefined) return sucesso(new Set());
  const itens = await cliente.from('pan_item').select('categoria_id').eq('documento_versao_id', versao).eq('mes', mes);
  if (itens.error !== null) return falha(falhaDoSupabase(itens.status));
  return sucesso(new Set(itens.data.map((item) => item.categoria_id)));
}

async function nomesDasCategorias(
  cliente: ClienteDoServidor,
  ids: ReadonlyArray<string>,
): Promise<Resultado<ReadonlyMap<string, string>, FalhaDeConexao>> {
  const { data, error, status } = await cliente
    .from('categoria_animal')
    .select('id, nome')
    .in('id', [...ids]);
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(new Map(data.map((categoria) => [categoria.id, categoria.nome])));
}

export async function lerCategoriasSemPlanoNoPan({
  cliente,
  fazendaId,
  ano,
  mes,
}: Pedido): Promise<Resultado<ReadonlyArray<CategoriaSemPlanoNoPan>, FalhaDeConexao>> {
  const categorias = await categoriasDoRebanho(cliente, fazendaId);
  if (!categorias.ok) return categorias;
  if (categorias.valor.length === 0) return sucesso([]);
  const [nomes, comPlano] = await Promise.all([
    nomesDasCategorias(cliente, categorias.valor),
    categoriasComPlano({ cliente, fazendaId, ano, mes }),
  ]);
  if (!nomes.ok) return nomes;
  if (!comPlano.ok) return comPlano;
  return sucesso(
    categorias.valor.map((id) => ({
      categoriaId: id,
      nome: nomes.valor.get(id) ?? 'Categoria',
      comPlano: comPlano.valor.has(id),
    })),
  );
}
