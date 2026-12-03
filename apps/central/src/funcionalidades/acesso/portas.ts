import type { Resultado } from '@central/dominio';

type Falha = { readonly codigo: string };

export type ConviteDeExemplo = {
  readonly quemConvidou: string;
  readonly fazenda: string;
  readonly papel: string;
  readonly validade: string;
  readonly celular: string;
};

export type TermoDeUso = {
  readonly versao: string;
  readonly resumo: string;
  readonly paragrafos: ReadonlyArray<string>;
};

export type ExemplosDoAcesso = {
  readonly pedirCodigo: (celular: string) => Promise<Resultado<null, Falha>>;
  readonly conferirCodigo: (codigo: string) => Promise<Resultado<null, Falha>>;
  readonly lerConvite: (codigo: string) => Promise<Resultado<ConviteDeExemplo, Falha>>;
  readonly lerTermo: () => Promise<Resultado<TermoDeUso, Falha>>;
};
