import type { RetiroGravado } from '@central/contratos';
import type { Resultado } from '@central/dominio';

export type ErroDoRetiro = { readonly codigo: 'sem_permissao' } | { readonly codigo: 'falha_no_servidor' };

type ContextoDoRetiroNoServidor = {
  readonly id: string;
  readonly fazendaId: string;
  readonly autorId: string;
};

export type PedidoDoRetiroNoServidor =
  | ({ readonly tipo: 'criar'; readonly nome: string } & ContextoDoRetiroNoServidor)
  | ({ readonly tipo: 'editar'; readonly nome: string } & ContextoDoRetiroNoServidor)
  | ({ readonly tipo: 'inativar' } & ContextoDoRetiroNoServidor);

export type ServidorDosRetiros = {
  readonly executar: (pedido: PedidoDoRetiroNoServidor) => Promise<Resultado<RetiroGravado, ErroDoRetiro>>;
};
