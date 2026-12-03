import type { LinhaQueSai, LoteDoCampo } from '@central/dominio';
import { lerInteiro } from './apoioDoRebanho.ts';

export type Digitadas = Readonly<Record<string, string>>;

export function linhasQueSaem(lote: LoteDoCampo | undefined, digitadas: Digitadas): ReadonlyArray<LinhaQueSai> {
  return (lote?.composicao ?? []).flatMap((linha) => {
    const cabecas = lerInteiro(digitadas[linha.id] ?? '');
    return cabecas !== null && cabecas > 0 ? [{ composicaoId: linha.id, cabecas }] : [];
  });
}

export function linhaAcima(lote: LoteDoCampo | undefined, digitadas: Digitadas): boolean {
  return (lote?.composicao ?? []).some((linha) => (lerInteiro(digitadas[linha.id] ?? '') ?? 0) > linha.cabecas);
}

export function totalQueSai(linhas: ReadonlyArray<LinhaQueSai>): number {
  return linhas.reduce((soma, { cabecas }) => soma + cabecas, 0);
}
