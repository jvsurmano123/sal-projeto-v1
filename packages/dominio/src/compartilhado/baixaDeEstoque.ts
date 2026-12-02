import type { DiaDaFazenda } from './datas.ts';

export type DestinoDaBaixa = 'sanitario' | 'trato';

export type BaixaDeEstoque = {
  readonly insumoId: string;
  readonly quantidade: number;
  readonly destino: DestinoDaBaixa;
  readonly dia: DiaDaFazenda;
};
