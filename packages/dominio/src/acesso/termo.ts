export type TermoDeUso = {
  readonly versao: number;
  readonly publicadoEm: string;
  readonly resumo: string;
  readonly paragrafos: ReadonlyArray<string>;
};

export type SituacaoDoTermo =
  | { readonly tipo: 'sem_termo' }
  | { readonly tipo: 'aceito'; readonly versao: number; readonly aceitoEm: string }
  | { readonly tipo: 'pendente'; readonly termo: TermoDeUso };

export function decidirSituacaoDoTermo(
  vigente: TermoDeUso | null,
  aceites: ReadonlyArray<{ readonly versao: number; readonly aceitoEm: string }>,
): SituacaoDoTermo {
  if (vigente === null) return { tipo: 'sem_termo' };
  const aceite = aceites.find(({ versao }) => versao === vigente.versao);
  return aceite === undefined
    ? { tipo: 'pendente', termo: vigente }
    : { tipo: 'aceito', versao: aceite.versao, aceitoEm: aceite.aceitoEm };
}
