import type { ComposicaoDoLote } from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';

export type LocalDoLote = { readonly tipo: 'pasto'; readonly pastoId: string } | { readonly tipo: 'curral' };

export type LoteAtivo = {
  readonly loteId: string;
  readonly nome: string;
  readonly local: LocalDoLote;
  readonly composicao: ComposicaoDoLote;
};

export type LeitorDeRebanho = {
  readonly lerLotesAtivos: (fazendaId: string) => Leitura<ReadonlyArray<LoteAtivo>>;
};
