import { esquemaDoPedidoDoComentario } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirComentarAcao(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'comentar-acao',
    entrada: esquemaDoPedidoDoComentario,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarComentario,
  });
}
