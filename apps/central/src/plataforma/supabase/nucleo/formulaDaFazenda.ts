import type { PublicarFechamento, SalvarFormula } from '@central/contratos';
import type { Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao, type FalhaDoComando } from './chamarFuncao.ts';

export type PedidoDeSalvarFormula = SalvarFormula;

export type PedidoDePublicarFechamento = PublicarFechamento;

export function salvarFormula(
  cliente: ClienteSupabase,
  pedido: PedidoDeSalvarFormula,
): Promise<Resultado<unknown, FalhaDoComando>> {
  return chamarFuncao(cliente, 'salvar-formula', pedido);
}

export function publicarFechamento(
  cliente: ClienteSupabase,
  pedido: PedidoDePublicarFechamento,
): Promise<Resultado<unknown, FalhaDoComando>> {
  return chamarFuncao(cliente, 'publicar-fechamento', pedido);
}
