import type { PedidoLgpd, TipoDePedidoLgpd } from '@central/contratos';
import type { Resultado } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar, NivelDaSessao } from './autenticacao.ts';
import type { ErroDoCasoDeUso } from './falhaDoCasoDeUso.ts';

export type PedidoRegistrado = { readonly pedidoId: string; readonly prazoEm: string };
export type PedidoAtendido = { readonly pedidoId: string; readonly prazoEm: string; readonly resumo: string };
export type PedidoLido = {
  readonly fazendaId: string;
  readonly titularId: string;
  readonly tipo: TipoDePedidoLgpd;
  readonly situacao: 'aberto' | 'atendido' | 'recusado';
};

export type ContaDoAuthAdmin = {
  readonly reescrever: (usuarioId: string) => Promise<boolean>;
};

export type ServidorDosPedidosLgpd = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly registrar: (
    pedido: Extract<PedidoLgpd, { acao: 'registrar' }>,
    usuarioId: string,
  ) => Promise<Resultado<PedidoRegistrado, ErroDoCasoDeUso>>;
  readonly lerPedido: (pedidoId: string) => Promise<Resultado<PedidoLido, ErroDoCasoDeUso>>;
  readonly atender: (
    pedidoId: string,
    usuarioId: string,
    nivelDaSessao: NivelDaSessao,
  ) => Promise<Resultado<PedidoAtendido, ErroDoCasoDeUso>>;
};

export type TipoDoPedido = TipoDePedidoLgpd;

export type OperacoesDosPedidos = Omit<ServidorDosPedidosLgpd, 'lerUsuarioParaAutorizar'>;

export function ligarPedidosLgpd(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  operacoes: OperacoesDosPedidos,
): ServidorDosPedidosLgpd {
  return { lerUsuarioParaAutorizar, ...operacoes };
}
