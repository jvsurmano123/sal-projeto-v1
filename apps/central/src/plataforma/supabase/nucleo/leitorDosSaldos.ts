import type { DadosDaTela, Leitura, Relogio } from '@central/aplicacao';
import type { DadosDosSaldosDaTelaDeEstoque } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { saldosDasLinhas } from './saldosDoEstoque.ts';

const COLUNAS_DO_SALDO =
  'id, insumo_fazenda_id, quilos, sacos, atualizado_em, insumo_fazenda(nome, estoque_seguranca_kg), suplemento(nome, embalagem(peso_kg, ativo)), estoque_custo(quilos_com_preco, valor_pago)';

export function criarLeitorDosSaldos(cliente: ClienteSupabase, relogio: Relogio) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDosSaldosDaTelaDeEstoque>> => {
    const [saldos, reais, ativos] = await Promise.all([
      cliente.from('estoque_saldo').select(COLUNAS_DO_SALDO).eq('fazenda_id', fazendaId),
      cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId }),
      cliente
        .from('insumo_fazenda')
        .select('id, nome, estoque_seguranca_kg')
        .eq('fazenda_id', fazendaId)
        .eq('ativo', true),
    ]);
    if (saldos.error !== null) return falha(falhaDaConsulta(saldos.status));
    if (reais.error !== null) return falha(falhaDaConsulta(reais.status));
    if (ativos.error !== null) return falha(falhaDaConsulta(ativos.status));
    return sucesso({
      origem: 'real',
      conteudo: saldosDasLinhas(saldos.data, reais.data ? 'sim' : 'nao', {
        agora: relogio.agora(),
        ativos: ativos.data,
      }),
    });
  };
}
