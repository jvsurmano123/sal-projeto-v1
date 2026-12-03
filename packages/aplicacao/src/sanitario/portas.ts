import type { AplicacaoSanitaria, Fuso, ItemDoCalendarioSanitario, LoteNoSanitario } from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';

export type LoteDoSanitario = LoteNoSanitario & {
  readonly retiroId: string;
  readonly versao: number;
  readonly fusoDaFazenda: Fuso;
};

export type LeitorDoSanitario = {
  readonly lerLoteDoSanitario: (fazendaId: string, loteId: string) => Leitura<LoteDoSanitario | null>;
  readonly lerItemVigente: (fazendaId: string, itemId: string) => Leitura<ItemDoCalendarioSanitario | null>;
  readonly lerAplicacoes: (
    fazendaId: string,
    loteId: string,
    itemId: string,
  ) => Leitura<ReadonlyArray<AplicacaoSanitaria>>;
};
