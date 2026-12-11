import { lerAmbienteDoBuild } from '../../app/ambiente';
import { clienteSupabaseCompartilhado } from '../supabase/clienteSupabase';
import {
  publicarFechamento as publicarFechamentoNoNucleo,
  salvarFormula as salvarFormulaNoNucleo,
  type PedidoDePublicarFechamento,
  type PedidoDeSalvarFormula,
} from '../supabase/nucleo/formulaDaFazenda';

export type { PedidoDePublicarFechamento, PedidoDeSalvarFormula };

function clienteDaCentral() {
  return clienteSupabaseCompartilhado(lerAmbienteDoBuild().supabase);
}

export function salvarFormula(pedido: PedidoDeSalvarFormula) {
  return salvarFormulaNoNucleo(clienteDaCentral(), pedido);
}

export function publicarFechamento(pedido: PedidoDePublicarFechamento) {
  return publicarFechamentoNoNucleo(clienteDaCentral(), pedido);
}
