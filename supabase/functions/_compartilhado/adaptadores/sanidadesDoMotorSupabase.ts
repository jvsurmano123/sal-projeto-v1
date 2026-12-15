import type { FalhaDeConexao } from '@central/aplicacao';
import { falha, sucesso, type Resultado, type SanidadeParaAlerta } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { lerTodasAsPaginas } from './todasAsPaginas.ts';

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
  const lidas = await lerTodasAsPaginas((de, ate) =>
    cliente
      .rpc('chaves_sanitarias_aplicadas', { p_fazenda_id: fazendaId, p_ano: ano })
      .order('categoria_id')
      .order('produto_id')
      .order('mes')
      .range(de, ate),
  );
  if (!lidas.ok) return lidas;
  return sucesso(
    new Set(lidas.valor.map((linha) => chaveDaAplicacao(linha.categoria_id, linha.produto_id, linha.mes))),
  );
}

function lerCalendarioVigente(cliente: ClienteDoServidor, fazendaId: string, ano: number) {
  return lerTodasAsPaginas((de, ate) =>
    cliente
      .from('calendario_sanitario_item_vigente')
      .select('id, categoria_id, mes, produto_id')
      .eq('fazenda_id', fazendaId)
      .eq('ano', ano)
      .order('id')
      .range(de, ate),
  );
}

export async function lerSanidades(
  cliente: ClienteDoServidor,
  fazendaId: string,
  ano: number,
): Promise<Resultado<ReadonlyArray<SanidadeParaAlerta>, FalhaDeConexao>> {
  const [calendario, aplicadas] = await Promise.all([
    lerCalendarioVigente(cliente, fazendaId, ano),
    itensAplicados(cliente, fazendaId, ano),
  ]);
  if (!calendario.ok) return calendario;
  if (!aplicadas.ok) return aplicadas;
  const produtos = await nomesDosProdutos(cliente, [...new Set(calendario.valor.map((item) => item.produto_id))]);
  if (!produtos.ok) return produtos;
  return sucesso(
    calendario.valor.map((item) => ({
      itemId: item.id,
      nome: produtos.valor.get(item.produto_id) ?? 'Produto sanitário',
      ano,
      mes: item.mes,
      aplicada: aplicadas.valor.has(chaveDaAplicacao(item.categoria_id, item.produto_id, item.mes)),
    })),
  );
}
