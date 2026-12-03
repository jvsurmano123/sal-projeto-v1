import { esquemaDoPedidoDoAlerta } from '@central/contratos';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

export function definirTratarAlerta(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'tratar-alerta',
    entrada: esquemaDoPedidoDoAlerta,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarAlerta,
  });
}
