import { esquemaDoPedidoDoClienteNovo } from '@central/contratos';
import type { ServidorDoConsultor } from '../_compartilhado/consultor.ts';
import { definirFuncaoDaGestao } from '../_compartilhado/gestao.ts';

export function definirCadastrarCliente(servidor: ServidorDoConsultor) {
  return definirFuncaoDaGestao({
    nome: 'cadastrar-cliente',
    entrada: esquemaDoPedidoDoClienteNovo,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarClienteNovo,
  });
}
