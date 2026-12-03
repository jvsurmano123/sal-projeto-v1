import { esquemaDoPedidoDaVisita } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirRegistrarVisita(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'registrar-visita',
    entrada: esquemaDoPedidoDaVisita,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarVisita,
  });
}
