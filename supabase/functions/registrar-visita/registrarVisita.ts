import { esquemaDoPedidoDaVisita, esquemaDoPedidoDoRelatorioDaVisita } from '@central/contratos';
import { z } from 'zod';
import { definirFuncaoDaGestao, type ServidorDaGestao } from '../_compartilhado/gestao.ts';

const esquemaDoPedido = esquemaDoPedidoDaVisita.extend({
  comando: z.union([esquemaDoPedidoDaVisita.shape.comando, esquemaDoPedidoDoRelatorioDaVisita.shape.comando]),
});

export function definirRegistrarVisita(servidor: ServidorDaGestao) {
  return definirFuncaoDaGestao({
    nome: 'registrar-visita',
    entrada: esquemaDoPedido,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarVisita,
  });
}
