import { esquemaDoPedidoDaImplantacao } from '@central/contratos';
import type { ServidorDoConsultor } from '../_compartilhado/consultor.ts';
import { definirFuncaoDaGestao } from '../_compartilhado/gestao.ts';

export function definirImplantarFazenda(servidor: ServidorDoConsultor) {
  return definirFuncaoDaGestao({
    nome: 'implantar-fazenda',
    entrada: esquemaDoPedidoDaImplantacao,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarImplantacao,
  });
}
