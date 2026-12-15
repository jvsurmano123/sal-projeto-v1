import { autorNaFazendaDaPessoa, type FazendaDaPessoa } from '@central/aplicacao';
import {
  conferirQuemDecideOLancamento,
  recusaParaDecidirPedido,
  type ErroDaAprovacao,
  type PedidoDeAprovacao,
  type RecusaDoPedido,
  type TipoDecididoPeloDono,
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

const TIPO_DO_LANCAMENTO: Readonly<Record<Exclude<TipoDoPedido, 'transferencia' | 'entrega'>, TipoDecididoPeloDono>> = {
  compra_venda: 'compra',
  abate: 'abate',
  ajuste_estoque: 'estoque_ajuste',
};

const MOTIVO_NO_CAMPO: Readonly<Partial<Record<ErroDaAprovacao['codigo'], string>>> = {
  nao_pode_decidir_o_proprio_lancamento: 'Você lançou este item: outra pessoa precisa decidir.',
  acao_desligada_para_o_usuario: MOTIVO_DA_RECUSA.acao_desligada_para_o_usuario,
  compra_venda_abate_so_admin_ou_dono: FORA_DO_PERFIL.compra_venda,
  ajuste_de_estoque_so_gerente_ou_dono: FORA_DO_PERFIL.ajuste_estoque,
};

function porQueNaoDecideNoCampo(item: ItemDeAprovacao, eu: string | null, fazenda: FazendaDaPessoa): string | null {
  const { tipo } = item.pedido;
  if (tipo === 'transferencia') return 'A transferência é recebida no campo, na tela Gado chegando.';
  if (tipo === 'entrega') return FORA_DO_PERFIL.entrega;
  const conferido = conferirQuemDecideOLancamento({
    usuario: autorNaFazendaDaPessoa(eu ?? '', fazenda),
    fazendaId: item.pedido.fazendaId,
    tipo: TIPO_DO_LANCAMENTO[tipo],
    autorId: item.pedido.solicitanteId,
  });
  if (conferido.ok) return null;
  return MOTIVO_NO_CAMPO[conferido.erro.codigo] ?? FORA_DO_PERFIL[tipo];
}

export function porQueNaoDecide(item: ItemDeAprovacao, eu: string | null, fazenda: FazendaDaPessoa): string | null {
  if (item.origem === 'campo') return porQueNaoDecideNoCampo(item, eu, fazenda);
  const recusa = recusaParaDecidirPedido(item.pedido, autorNaFazendaDaPessoa(eu ?? '', fazenda));
  if (recusa === null) return null;
  return recusa.codigo === 'acao_fora_do_perfil' ? FORA_DO_PERFIL[item.pedido.tipo] : MOTIVO_DA_RECUSA[recusa.codigo];
}
