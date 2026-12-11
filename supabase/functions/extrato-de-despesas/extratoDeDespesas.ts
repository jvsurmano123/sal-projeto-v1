import {
  esquemaDoPedidoDoExtratoDeDespesas,
  type ExtratoDeDespesas,
  type PedidoDoExtratoDeDespesas,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { DespesasDoServidor } from '../_compartilhado/despesasDoServidor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirExtratoDeDespesas(
  servidor: DespesasDoServidor,
): DefinicaoDaFuncao<PedidoDoExtratoDeDespesas, ExtratoDeDespesas> {
  return {
    nome: 'extrato-de-despesas',
    entrada: esquemaDoPedidoDoExtratoDeDespesas,
    executar: async (pedido, { usuario }) => {
      const lido = await servidor.lerExtrato({
        usuarioId: usuario.id,
        clienteId: pedido.clienteId,
        competencia: pedido.competencia,
      });
      return lido.ok ? sucesso(lido.valor) : falha(falhaDoCasoDeUso(lido.erro));
    },
  };
}
