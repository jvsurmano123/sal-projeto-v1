import type { ComandoDeCadastrarPasto } from '@central/aplicacao';
import type { PastoParaInativar, Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import { relogioDoAparelho } from '../../relogio.ts';
import { criarAdaptadoresDoNucleo } from './adaptadoresDoNucleo.ts';
import { criarComandosDoNucleo, type ComandosDoNucleo } from './comandos.ts';
import { criarResumoDaEntrega } from './resumoDaEntrega.ts';

export type NucleoReal = ReturnType<typeof criarNucleoReal>;

type FalhaDoComando = {
  readonly codigo: string;
  readonly campo?: string;
  readonly nome?: string;
  readonly pastos?: ReadonlyArray<PastoParaInativar>;
};

type ComandoPelaTela<Caso> = Caso extends (pedido: infer Pedido) => unknown
  ? (pedido: Pedido) => Promise<Resultado<unknown, FalhaDoComando>>
  : never;

export type TrocarComandos<Casos extends Record<keyof ComandosDoNucleo, unknown>> = Omit<
  Casos,
  keyof ComandosDoNucleo | 'cadastrarPasto'
> & { readonly [K in Exclude<keyof ComandosDoNucleo, 'cadastrarPasto'>]: ComandoPelaTela<Casos[K]> } & {
  readonly cadastrarPasto: (
    pedido: ComandoDeCadastrarPasto,
  ) => Promise<Resultado<{ readonly pastoId: string }, FalhaDoComando>>;
};

function criarNucleoReal(cliente: ClienteSupabase) {
  return {
    adaptadores: criarAdaptadoresDoNucleo(cliente, relogioDoAparelho),
    comandos: criarComandosDoNucleo({ cliente, ids: geradorDeIdDoAparelho }),
    resumir: criarResumoDaEntrega(cliente),
  };
}

export function nucleoReal(nucleo: 'ligada' | 'desligada', cliente: ClienteSupabase): NucleoReal | undefined {
  return nucleo === 'ligada' ? criarNucleoReal(cliente) : undefined;
}
