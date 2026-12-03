import { esquemaDoPedidoDaSatisfacao } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirResponderSatisfacao(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'responder-satisfacao',
    entrada: esquemaDoPedidoDaSatisfacao,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarSatisfacao,
  });
}
