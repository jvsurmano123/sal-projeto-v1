import type { AreasDaSaude, FaixaDaSaude } from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';

export type FazendaComVinculo = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly municipio: string | undefined;
  readonly uf: string | undefined;
  readonly ativa: boolean;
  readonly clienteId: string;
  readonly clienteNome: string;
};

export type SituacaoDaSaudeDaFazenda = 'calculada' | 'sem_nota' | 'em_implantacao';

export type SaudeDaFazenda = {
  readonly fazendaId: string;
  readonly clienteId: string;
  readonly situacao: SituacaoDaSaudeDaFazenda;
  readonly nota: number | null;
  readonly faixa: FaixaDaSaude;
  readonly areas: AreasDaSaude;
};

export type ContratoDaCarteira = { readonly clienteId: string; readonly fim: string | null };

export type VisitaDaCarteira = { readonly fazendaId: string; readonly dia: string };

export type AlertaDaCarteira = { readonly fazendaId: string };

export type ResumoDaCarteira = {
  readonly saudes: ReadonlyArray<SaudeDaFazenda>;
  readonly contratos: ReadonlyArray<ContratoDaCarteira>;
  readonly ultimasVisitas: ReadonlyArray<VisitaDaCarteira>;
  readonly alertas: ReadonlyArray<AlertaDaCarteira>;
};

export type LeitorDaCarteira = {
  readonly lerFazendasComVinculo: (usuarioId: string) => Leitura<ReadonlyArray<FazendaComVinculo>>;
  readonly lerResumoDaCarteira: (
    fazendaIds: ReadonlyArray<string>,
    clienteIds: ReadonlyArray<string>,
  ) => Leitura<ResumoDaCarteira>;
};
