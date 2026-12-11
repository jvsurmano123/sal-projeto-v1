import type { FaixaDeToleranciaDoPadrao } from './tipos.ts';

const PORCENTAGEM = 100;

function normalizar(nome: string): string {
  return nome.trim().toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ');
}

export function faixaDoSuplemento(
  faixas: ReadonlyArray<FaixaDeToleranciaDoPadrao>,
  nomeDoSuplemento: string,
): FaixaDeToleranciaDoPadrao | undefined {
  const procurado = normalizar(nomeDoSuplemento);
  return faixas.find((faixa) => normalizar(faixa.suplemento) === procurado);
}

export function toleranciaDaFaixa(alvo: number, faixa: FaixaDeToleranciaDoPadrao): number {
  if (alvo <= 0) return 0;
  const desvio = Math.max(Math.abs(alvo - faixa.minimo), Math.abs(faixa.maximo - alvo));
  return Math.round((desvio / alvo) * PORCENTAGEM);
}

export function toleranciaDaCategoria({
  alvo,
  nomeDoSuplemento,
  faixas,
  toleranciaPadraoPct,
}: {
  readonly alvo: number;
  readonly nomeDoSuplemento: string;
  readonly faixas: ReadonlyArray<FaixaDeToleranciaDoPadrao>;
  readonly toleranciaPadraoPct: number;
}): number {
  const faixa = faixaDoSuplemento(faixas, nomeDoSuplemento);
  return faixa === undefined ? toleranciaPadraoPct : toleranciaDaFaixa(alvo, faixa);
}
