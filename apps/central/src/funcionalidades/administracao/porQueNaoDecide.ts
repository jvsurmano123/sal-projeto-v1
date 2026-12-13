import { autorNaFazendaDaPessoa, type FazendaDaPessoa } from '@central/aplicacao';
import {
  recusaParaDecidirPedido,
  type PapelNoComando,
  type PedidoDeAprovacao,
  type RecusaDoPedido,
  type TipoDoPedido,
} from '@central/dominio';

export type ItemDeAprovacao = { readonly origem: 'pedido' | 'campo'; readonly pedido: PedidoDeAprovacao };

const FORA_DO_PERFIL: Readonly<Record<TipoDoPedido, string>> = {
  transferencia: 'Só o gerente, o admin ou o dono decide a transferência.',
  compra_venda: 'Só o admin ou o dono decide compra, venda e abate.',
  abate: 'Só o admin ou o dono decide compra, venda e abate.',
  ajuste_estoque: 'Só o gerente, o admin ou o dono decide o ajuste de estoque.',
  entrega: 'Só o gestor da região ou a diretoria decide a entrega.',
};

const MOTIVO_DA_RECUSA: Readonly<Record<Exclude<RecusaDoPedido['codigo'], 'acao_fora_do_perfil'>, string>> = {
  acao_desligada_para_o_usuario: 'A permissão de aprovar está desligada para você nesta fazenda.',
  sem_vinculo_com_a_fazenda: 'Você não tem acesso para decidir pedidos desta fazenda.',
  pedido_da_propria_pessoa: 'Você fez este pedido: outra pessoa precisa decidir.',
  situacao_nao_permite: 'Este pedido já foi respondido.',
  motivo_obrigatorio: 'Informe o motivo da rejeição.',
  registro_nao_encontrado: 'Este pedido não existe mais.',
};

export function porQueNaoDecideNoCampo(tipo: TipoDoPedido, papel: PapelNoComando): string | null {
  if (tipo === 'transferencia') return 'A transferência é recebida pelo capataz do retiro de destino, no campo.';
  const donoOuAdmin = papel === 'admin' || papel === 'dono_cliente';
  if (tipo === 'compra_venda' || tipo === 'abate') {
    return donoOuAdmin ? null : 'Só o admin ou o dono decide compra, venda e abate.';
  }
  if (tipo === 'ajuste_estoque') {
    return donoOuAdmin || papel === 'gerente' ? null : 'Só o gerente, o admin ou o dono decide o ajuste de estoque.';
  }
  return 'Só o dono decide este tipo de pedido.';
}

export function porQueNaoDecide(item: ItemDeAprovacao, eu: string | null, fazenda: FazendaDaPessoa): string | null {
  if (item.origem === 'campo') {
    if (item.pedido.solicitanteId === eu) return 'Você lançou este item: outra pessoa precisa decidir.';
    return porQueNaoDecideNoCampo(item.pedido.tipo, fazenda.papel);
  }
  const recusa = recusaParaDecidirPedido(item.pedido, autorNaFazendaDaPessoa(eu ?? '', fazenda));
  if (recusa === null) return null;
  return recusa.codigo === 'acao_fora_do_perfil' ? FORA_DO_PERFIL[item.pedido.tipo] : MOTIVO_DA_RECUSA[recusa.codigo];
}
