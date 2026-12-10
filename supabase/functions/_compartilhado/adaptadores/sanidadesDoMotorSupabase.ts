import type { FalhaDeConexao } from '@central/aplicacao';
import { falha, sucesso, type Resultado, type SanidadeParaAlerta } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

async function nomesDosProdutos(
  cliente: ClienteDoServidor,
  ids: ReadonlyArray<string>,
): Promise<Resultado<ReadonlyMap<string, string>, FalhaDeConexao>> {
  if (ids.length === 0) return sucesso(new Map());
  const { data, error, status } = await cliente
    .from('insumo_fazenda')
    .select('id, nome')
    .in('id', [...ids]);
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(new Map(data.map((produto) => [produto.id, produto.nome])));
}

function chaveDaAplicacao(categoriaId: string, produtoId: string, mes: number): string {
  return `${categoriaId}:${produtoId}:${String(mes)}`;
}

async function itensAplicados(
  cliente: ClienteDoServidor,
  fazendaId: string,
  ano: number,
): Promise<Resultado<ReadonlySet<string>, FalhaDeConexao>> {
  const { data, error, status } = await cliente.rpc('chaves_sanitarias_aplicadas', {
    p_fazenda_id: fazendaId,
    p_ano: ano,
  });
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(new Set(data.map((linha) => chaveDaAplicacao(linha.categoria_id, linha.produto_id, linha.mes))));
}

export async function lerSanidades(
  cliente: ClienteDoServidor,
  fazendaId: string,
  ano: number,
): Promise<Resultado<ReadonlyArray<SanidadeParaAlerta>, FalhaDeConexao>> {
  const [calendario, aplicadas] = await Promise.all([
    cliente
      .from('calendario_sanitario_item_vigente')
      .select('id, categoria_id, mes, produto_id')
      .eq('fazenda_id', fazendaId)
      .eq('ano', ano),
    itensAplicados(cliente, fazendaId, ano),
  ]);
  if (calendario.error !== null) return falha(falhaDoSupabase(calendario.status));
  if (!aplicadas.ok) return aplicadas;
  const produtos = await nomesDosProdutos(cliente, [...new Set(calendario.data.map((item) => item.produto_id))]);
  if (!produtos.ok) return produtos;
  return sucesso(
    calendario.data.map((item) => ({
      itemId: item.id,
      nome: produtos.valor.get(item.produto_id) ?? 'Produto sanitário',
      ano,
      mes: item.mes,
      aplicada: aplicadas.valor.has(chaveDaAplicacao(item.categoria_id, item.produto_id, item.mes)),
    })),
  );
}
