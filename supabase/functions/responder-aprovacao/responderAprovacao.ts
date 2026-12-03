import { esquemaDoPedidoDeAprovacao } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirResponderAprovacao(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'responder-aprovacao',
    entrada: esquemaDoPedidoDeAprovacao,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarPedido,
  });
}
