import type { Resultado } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import type { FalhaNaFuncao } from './resposta.ts';

export type PedidoDoNovoInsumo = {
  readonly fazendaId: string;
  readonly codigo: string;
  readonly autorId: string;
};

export type PedidoDoPrecoDaEntrada = {
  readonly fazendaId: string;
  readonly entradaEventoId: string;
  readonly precoKg: number;
  readonly autorId: string;
};

export type ServidorDoEstoqueDaFazenda = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly criarInsumoDoCatalogo: (pedido: PedidoDoNovoInsumo) => Promise<Resultado<string, FalhaNaFuncao>>;
  readonly completarPrecoDaEntrada: (pedido: PedidoDoPrecoDaEntrada) => Promise<Resultado<null, FalhaNaFuncao>>;
};
