import type { Resultado } from '@central/dominio';

type Falha = { readonly codigo: string };

export type ExemplosDoAcesso = {
  readonly pedirCodigo: (celular: string) => Promise<Resultado<null, Falha>>;
  readonly conferirCodigo: (codigo: string) => Promise<Resultado<null, Falha>>;
};

export type SituacaoDoAvisoNoAparelho =
  'sem_suporte' | 'instalar_no_iphone' | 'indisponivel' | 'desligado' | 'bloqueado' | 'ligado';

export type FalhaDoAvisoNoAparelho = {
  readonly codigo: 'negado' | 'sem_conexao' | 'falha_no_servidor' | 'falha_no_aparelho';
};

export type AvisoNoAparelho = {
  readonly ler: () => Promise<SituacaoDoAvisoNoAparelho>;
  readonly ligar: () => Promise<Resultado<SituacaoDoAvisoNoAparelho, FalhaDoAvisoNoAparelho>>;
  readonly desligar: () => Promise<Resultado<SituacaoDoAvisoNoAparelho, FalhaDoAvisoNoAparelho>>;
  readonly esquecerAoSair: () => Promise<void>;
  readonly retomarPendencias: () => Promise<void>;
};
