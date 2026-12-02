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

export type LeitorDaCarteira = {
  readonly lerFazendasComVinculo: (usuarioId: string) => Leitura<ReadonlyArray<FazendaComVinculo>>;
};
