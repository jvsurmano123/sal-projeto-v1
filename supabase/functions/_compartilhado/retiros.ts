import type { RetiroGravado } from '@central/contratos';
import type { Resultado } from '@central/dominio';

export type ErroDoRetiro = { readonly codigo: 'sem_permissao' } | { readonly codigo: 'falha_no_servidor' };

export type PedidoDoRetiroNoServidor =
  | { readonly tipo: 'criar'; readonly id: string; readonly fazendaId: string; readonly nome: string }
  | { readonly tipo: 'inativar'; readonly id: string; readonly fazendaId: string };

export type ServidorDosRetiros = {
  readonly executar: (pedido: PedidoDoRetiroNoServidor) => Promise<Resultado<RetiroGravado, ErroDoRetiro>>;
};
