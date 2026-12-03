import type { Resultado } from '@central/dominio';

type Falha = { readonly codigo: string };

export type ExemplosDoAcesso = {
  readonly pedirCodigo: (celular: string) => Promise<Resultado<null, Falha>>;
  readonly conferirCodigo: (codigo: string) => Promise<Resultado<null, Falha>>;
};
