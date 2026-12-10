import type { FazendaDaLotacao } from '@central/aplicacao';
import type { Resultado } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import type { FalhaNaFuncao } from './resposta.ts';

export type PedidoDaProjecaoDoCliente = {
  readonly fazendaId: string;
  readonly conteudo: Record<string, unknown>;
  readonly autorId: string;
};

export type ServidorDaProjecaoDoCliente<Gravacao> = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly lerFazenda: (fazendaId: string) => Promise<FazendaDaLotacao | undefined>;
  readonly gravar: (pedido: PedidoDaProjecaoDoCliente) => Promise<Resultado<Gravacao, FalhaNaFuncao>>;
};
