const PAPEIS_NA_EQUIPE_MAXIMA = ['consultor', 'gestor', 'diretoria', 'diretoria_tecnica', 'suporte'] as const;

export type PapelNaEquipeMaxima = (typeof PAPEIS_NA_EQUIPE_MAXIMA)[number];

export type AcessoACentral =
  | { readonly tipo: 'liberado'; readonly papeis: ReadonlyArray<PapelNaEquipeMaxima> }
  | { readonly tipo: 'pelo_app_atual' };

export function ehPapelNaEquipeMaxima(papel: string): papel is PapelNaEquipeMaxima {
  return PAPEIS_NA_EQUIPE_MAXIMA.some((conhecido) => conhecido === papel);
}

export function decidirAcessoACentral(papeisAtivos: ReadonlyArray<PapelNaEquipeMaxima>): AcessoACentral {
  if (papeisAtivos.length === 0) {
    return { tipo: 'pelo_app_atual' };
  }
  return { tipo: 'liberado', papeis: [...new Set(papeisAtivos)] };
}
