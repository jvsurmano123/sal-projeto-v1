import type { CapatazesGravados, ItemDaEstruturaGravado, PedidoDaEstrutura } from '@central/contratos';
import type { PessoaNaFazendaParaCapataz, Resultado } from '@central/dominio';

export type ErroDaEstrutura =
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'falha_no_servidor' }
  | { readonly codigo: 'nome_repetido' }
  | { readonly codigo: 'referencia_de_outra_fazenda' }
  | { readonly codigo: 'chave_reutilizada' }
  | { readonly codigo: 'regra_recusada' };

export type PedidoDaEstruturaNoServidor = {
  readonly id: string;
  readonly autorId: string;
  readonly pedido: PedidoDaEstrutura['comando'];
};

export type ServidorDaEstrutura = {
  readonly executar: (
    pedido: PedidoDaEstruturaNoServidor,
  ) => Promise<Resultado<ItemDaEstruturaGravado, ErroDaEstrutura>>;
};

export type PedidoDeCapatazesNoServidor = {
  readonly retiroId: string;
  readonly fazendaId: string;
  readonly autorId: string;
  readonly usuarioIds: ReadonlyArray<string>;
};

export type ServidorDosCapatazes = {
  readonly lerPessoas: (
    fazendaId: string,
  ) => Promise<Resultado<ReadonlyArray<PessoaNaFazendaParaCapataz>, ErroDaEstrutura>>;
  readonly definir: (pedido: PedidoDeCapatazesNoServidor) => Promise<Resultado<CapatazesGravados, ErroDaEstrutura>>;
};
