import { esquemaDoPedidoDaEquipe } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirGerirEquipeFazenda(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'gerir-equipe-fazenda',
    entrada: esquemaDoPedidoDaEquipe,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarEquipe,
  });
}
