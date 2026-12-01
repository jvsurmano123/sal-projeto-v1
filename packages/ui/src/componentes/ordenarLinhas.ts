export type Direcao = 'crescente' | 'decrescente';

export type ValorOrdenavel = string | number;

const comparadorDeTexto = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

function comparar(a: ValorOrdenavel, b: ValorOrdenavel) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return comparadorDeTexto.compare(String(a), String(b));
}

export function ordenarLinhas<Linha>(
  linhas: readonly Linha[],
  valorDaLinha: (linha: Linha) => ValorOrdenavel,
  direcao: Direcao,
): Linha[] {
  const sinal = direcao === 'crescente' ? 1 : -1;
  return [...linhas].sort((a, b) => sinal * comparar(valorDaLinha(a), valorDaLinha(b)));
}

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}

export function filtrarLinhas<Linha>(
  linhas: readonly Linha[],
  textoDaLinha: (linha: Linha) => string,
  termo: string,
): readonly Linha[] {
  const procurado = normalizar(termo);
  if (!procurado) return linhas;
  return linhas.filter((linha) => normalizar(textoDaLinha(linha)).includes(procurado));
}
