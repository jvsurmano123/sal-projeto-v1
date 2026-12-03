import { esquemaDoPedidoDaDespesa } from '@central/contratos';
import type { ServidorDoConsultor } from '../_compartilhado/consultor.ts';
import { definirFuncaoDaGestao } from '../_compartilhado/gestao.ts';

export function definirRegistrarDespesa(servidor: ServidorDoConsultor) {
  return definirFuncaoDaGestao({
    nome: 'registrar-despesa',
    entrada: esquemaDoPedidoDaDespesa,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarDespesa,
  });
}
