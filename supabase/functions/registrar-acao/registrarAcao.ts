import { esquemaDoPedidoDaAcao } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirRegistrarAcao(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'registrar-acao',
    entrada: esquemaDoPedidoDaAcao,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarAcao,
  });
}
