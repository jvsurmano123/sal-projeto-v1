import { esquemaDoPedidoDoContrato } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirGerirContrato(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'gerir-contrato',
    entrada: esquemaDoPedidoDoContrato,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarContrato,
  });
}
