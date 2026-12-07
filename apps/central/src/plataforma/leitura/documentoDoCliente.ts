import { lerAmbienteDoBuild } from '../../app/ambiente';
import { clienteSupabaseCompartilhado } from '../supabase/clienteSupabase';
import {
  salvarDocumentoDoCliente as salvarDocumentoNoNucleo,
  type PedidoDoDocumentoDoCliente,
} from '../supabase/nucleo/documentoDoCliente';

export type { PedidoDoDocumentoDoCliente };

function clienteDaCentral() {
  return clienteSupabaseCompartilhado(lerAmbienteDoBuild().supabase);
}

export function salvarDocumentoDoCliente(pedido: PedidoDoDocumentoDoCliente) {
  return salvarDocumentoNoNucleo(clienteDaCentral(), pedido);
}
