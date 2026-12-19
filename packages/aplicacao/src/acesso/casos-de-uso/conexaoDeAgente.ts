import type { Resultado } from '@central/dominio';
import type { FalhaDaConexaoDeAgente, PedidoDeConexao, PedidosDeConexao } from '../portas.ts';

export function criarAbrirPedidoDeConexao(dependencias: { readonly pedidosDeConexao: PedidosDeConexao }) {
  const { pedidosDeConexao } = dependencias;
  return async function abrirPedidoDeConexao(
    autorizacaoId: string,
  ): Promise<Resultado<PedidoDeConexao, FalhaDaConexaoDeAgente>> {
    if ((await pedidosDeConexao.nivelDaSessao()) === 'aal2') {
      const confirmada = await pedidosDeConexao.confirmarComSegundoFator(autorizacaoId);
      if (!confirmada.ok) return confirmada;
    }
    return pedidosDeConexao.lerPedido(autorizacaoId);
  };
}
