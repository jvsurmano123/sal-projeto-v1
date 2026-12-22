const PREFIXO = 'central:campo:rascunho';
const TEXTO_GRANDE = 100_000;
const LIMITE_NO_APARELHO = 2_500_000;

export type GuardaDeRascunhos = {
  readonly ler: (chave: string) => string | null;
  readonly escrever: (chave: string, texto: string | null) => void;
  readonly chaves: () => ReadonlyArray<string>;
  readonly soNaMemoria: () => ReadonlyArray<string>;
  readonly limpar: (inicio: string) => void;
  readonly edicao: () => number;
  readonly assinar: (aoMudar: () => void) => () => void;
};

function chavesNoAparelho(inicio: string): ReadonlyArray<string> {
  try {
    return Object.keys(window.localStorage).filter((chave) => chave.startsWith(inicio));
  } catch {
    return [];
  }
}

function lerDoAparelho(chave: string): string {
  try {
    return window.localStorage.getItem(chave) ?? '';
  } catch {
    return '';
  }
}

function cabeNoAparelho(chave: string, texto: string): boolean {
  if (texto.length < TEXTO_GRANDE) return true;
  const usado = chavesNoAparelho(PREFIXO)
    .filter((outra) => outra !== chave)
    .reduce((soma, outra) => soma + lerDoAparelho(outra).length, 0);
  return usado + texto.length <= LIMITE_NO_APARELHO;
}

function gravarNoAparelho(chave: string, texto: string | null): boolean {
  try {
    window.localStorage.removeItem(chave);
    if (texto === null) return true;
    if (!cabeNoAparelho(chave, texto)) return false;
    window.localStorage.setItem(chave, texto);
    return true;
  } catch {
    return texto === null;
  }
}

export function criarGuardaDeRascunhos(usuarioId: string): GuardaDeRascunhos {
  const prefixo = `${PREFIXO}:${usuarioId}:`;
  const textos = new Map(
    chavesNoAparelho(prefixo).map((chave) => [chave.slice(prefixo.length), lerDoAparelho(chave)] as const),
  );
  const naMemoria = new Set<string>();
  const ouvintes = new Set<() => void>();
  let edicao = 0;
  const escrever = (chave: string, texto: string | null) => {
    if (texto === null) textos.delete(chave);
    else textos.set(chave, texto);
    if (gravarNoAparelho(`${prefixo}${chave}`, texto)) naMemoria.delete(chave);
    else naMemoria.add(chave);
    edicao += 1;
    for (const avisar of ouvintes) avisar();
  };
  return {
    ler: (chave) => textos.get(chave) ?? null,
    escrever,
    chaves: () => [...textos.keys()],
    soNaMemoria: () => [...naMemoria],
    limpar: (inicio) => {
      for (const chave of [...textos.keys()].filter((atual) => atual.startsWith(inicio))) escrever(chave, null);
    },
    edicao: () => edicao,
    assinar: (aoMudar) => {
      ouvintes.add(aoMudar);
      return () => {
        ouvintes.delete(aoMudar);
      };
    },
  };
}

export type RascunhosDoAparelho = {
  readonly daPessoa: (usuarioId: string) => GuardaDeRascunhos;
  readonly temSoNaMemoria: () => boolean;
  readonly esquecer: () => void;
};

export function criarRascunhosDoAparelho(): RascunhosDoAparelho {
  let atual: { readonly usuarioId: string; readonly guarda: GuardaDeRascunhos } | null = null;
  return {
    daPessoa: (usuarioId) => {
      if (atual?.usuarioId !== usuarioId) atual = { usuarioId, guarda: criarGuardaDeRascunhos(usuarioId) };
      return atual.guarda;
    },
    temSoNaMemoria: () => (atual?.guarda.soNaMemoria().length ?? 0) > 0,
    esquecer: () => {
      atual = null;
    },
  };
}
