import { esquemaDoPedidoDaCarteira } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirDistribuirCarteira(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'distribuir-carteira',
    entrada: esquemaDoPedidoDaCarteira,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarCarteira,
  });
}
