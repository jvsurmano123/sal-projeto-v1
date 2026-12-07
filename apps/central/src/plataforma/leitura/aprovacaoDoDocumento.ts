import { lerAmbienteDoBuild } from '../../app/ambiente';
import { clienteSupabaseCompartilhado } from '../supabase/clienteSupabase';
import {
  criarGravadorDaAprovacao,
  criarLeitorDaAprovacao,
  type AcaoDaAprovacao,
  type AprovacaoNaTela,
  type PedidoDaAprovacaoNaTela,
} from '../supabase/nucleo/aprovacaoDoDocumento';

export type { AcaoDaAprovacao, AprovacaoNaTela, PedidoDaAprovacaoNaTela };

function clienteDaCentral() {
  return clienteSupabaseCompartilhado(lerAmbienteDoBuild().supabase);
}

export function lerAprovacaoDoDocumento(pedido: PedidoDaAprovacaoNaTela) {
  return criarLeitorDaAprovacao(clienteDaCentral())(pedido);
}

export function gravarAprovacaoDoDocumento(
  pedido: PedidoDaAprovacaoNaTela & { readonly acao: AcaoDaAprovacao; readonly comentario: string | null },
) {
  return criarGravadorDaAprovacao(clienteDaCentral())(pedido);
}
