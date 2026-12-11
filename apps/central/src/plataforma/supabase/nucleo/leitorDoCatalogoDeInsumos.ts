import type { ItemDoCatalogoDeInsumos, LeitorDoCatalogoDeInsumos } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';

export type LinhaDoCatalogoDeInsumos = {
  readonly codigo: string;
  readonly nome: string;
  readonly tipo: string;
  readonly unidade_uso: string;
  readonly insumo_catalogo_id: string | null;
};

export function itensQueFaltamNaFazenda(
  linhas: ReadonlyArray<LinhaDoCatalogoDeInsumos>,
  jaNaFazenda: ReadonlyArray<string | null>,
): ReadonlyArray<ItemDoCatalogoDeInsumos> {
  const cadastrados = new Set(jaNaFazenda.filter((id) => id !== null));
  return linhas
    .filter((linha) => linha.insumo_catalogo_id === null || !cadastrados.has(linha.insumo_catalogo_id))
    .map(({ codigo, nome, tipo, unidade_uso }) => ({ codigo, nome, tipo, unidade: unidade_uso }));
}

export function criarLeitorDoCatalogoDeInsumos(cliente: ClienteSupabase): LeitorDoCatalogoDeInsumos {
  return async (fazendaId) => {
    const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'insumos').maybeSingle();
    if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
    if (versao.data === null) return sucesso([]);
    const [itens, daFazenda] = await Promise.all([
      cliente
        .from('insumo_catalogo_item')
        .select('codigo, nome, tipo, unidade_uso, insumo_catalogo_id')
        .eq('padrao_versao_id', versao.data.id)
        .order('ordem'),
      cliente.from('insumo_fazenda').select('insumo_catalogo_id').eq('fazenda_id', fazendaId).eq('ativo', true),
    ]);
    if (itens.error !== null) return falha(falhaDaConsulta(itens.status));
    if (daFazenda.error !== null) return falha(falhaDaConsulta(daFazenda.status));
    return sucesso(
      itensQueFaltamNaFazenda(
        itens.data,
        daFazenda.data.map(({ insumo_catalogo_id }) => insumo_catalogo_id),
      ),
    );
  };
}
