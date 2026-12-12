import type { Resultado } from '@central/dominio';
import type { FalhaDoPedidoDeGestao } from '../gestao/portas.ts';

export type PedidoDoConviteDeAdmin = {
  readonly id: string;
  readonly fazendaId: string;
  readonly nome: string;
  readonly email: string;
};

export type PedidoDoAdminSemEmail = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly nomeDeUsuario?: string;
};

export type AdminSemEmailCriado = { readonly nomeDeUsuario: string; readonly codigo: string };

export type PortaDoConviteDeAdmin = {
  readonly convidarPorEmail: (pedido: PedidoDoConviteDeAdmin) => Promise<Resultado<null, FalhaDoPedidoDeGestao>>;
  readonly criarSemEmail: (
    pedido: PedidoDoAdminSemEmail,
  ) => Promise<Resultado<AdminSemEmailCriado, FalhaDoPedidoDeGestao>>;
};
