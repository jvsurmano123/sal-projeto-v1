const PREFIXO = 'central.visita.resumo';

export type Rascunho = { readonly texto: string; readonly lido: string | null };

export type GuardaDoRascunho = {
  readonly ler: () => Rascunho | null;
  readonly guardar: (rascunho: Rascunho | null) => void;
};

function rascunhoEscrito(cru: string | null): Rascunho | null {
  if (cru === null) return null;
  const lido: unknown = JSON.parse(cru);
  if (typeof lido !== 'object' || lido === null || !('texto' in lido) || !('lido' in lido)) return null;
  const { texto, lido: anterior } = lido;
  if (typeof texto !== 'string') return null;
  return typeof anterior === 'string' || anterior === null ? { texto, lido: anterior } : null;
}

export function criarGuardaDoRascunho(visitaId: string, usuarioId: string): GuardaDoRascunho {
  const chave = `${PREFIXO}:${usuarioId}:${visitaId}`;
  return {
    ler: () => {
      try {
        return rascunhoEscrito(window.localStorage.getItem(chave));
      } catch {
        return null;
      }
    },
    guardar: (rascunho) => {
      try {
        if (rascunho === null) window.localStorage.removeItem(chave);
        else window.localStorage.setItem(chave, JSON.stringify(rascunho));
      } catch {
        return;
      }
    },
  };
}
