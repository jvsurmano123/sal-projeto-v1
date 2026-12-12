import type { EnvioDaGestao } from '@central/aplicacao';
import type { Resultado } from '@central/dominio';
import type { CapturaDoChamado, ChamadoDoSuporte } from './tipos.ts';

export type * from './tipos.ts';

export type FalhaDaLeituraDoSuporte = { readonly codigo: string; readonly motivo?: string };

export type PedidoDeResposta = { readonly chave: string; readonly chamadoId: string; readonly resposta: string };

export type PortasDoSuporte = {
  readonly lerChamados: () => Promise<Resultado<ReadonlyArray<ChamadoDoSuporte>, FalhaDaLeituraDoSuporte>>;
  readonly lerCaptura: (chamadoId: string) => Promise<Resultado<CapturaDoChamado, FalhaDaLeituraDoSuporte>>;
  readonly responderChamado: (pedido: PedidoDeResposta) => EnvioDaGestao;
};
