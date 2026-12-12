import type { ProcedimentoOperacional, Resultado } from '@central/dominio';

export type PopsPublicados = {
  readonly versao: number | null;
  readonly pops: ReadonlyArray<ProcedimentoOperacional>;
};

export type FalhaDaAjuda = { readonly codigo: string; readonly motivo?: string };

export type LeitorDaAjuda = {
  readonly lerPopsPublicados: () => Promise<Resultado<PopsPublicados, FalhaDaAjuda>>;
};
