import { paraInstante, type Instante } from '@central/dominio';
import type { ConfiancaNoAparelho } from '@central/aplicacao';

export const PREFIXO_DA_CONFIANCA_NO_APARELHO = 'central:confiar-no-aparelho:';

export type GuardaDeConfianca = Pick<Storage, 'getItem' | 'setItem'>;

function lerInstante(guardado: string | null): Instante | undefined {
  const numero = Number(guardado);
  if (guardado === null || !Number.isSafeInteger(numero)) return undefined;
  try {
    return paraInstante(numero);
  } catch {
    return undefined;
  }
}

export function criarConfiancaNoAparelho(guarda: GuardaDeConfianca) {
  return {
    lerConfiarAte: (usuarioId) => lerInstante(guarda.getItem(`${PREFIXO_DA_CONFIANCA_NO_APARELHO}${usuarioId}`)),
    confiarAte: (usuarioId, ate) => {
      guarda.setItem(`${PREFIXO_DA_CONFIANCA_NO_APARELHO}${usuarioId}`, String(ate));
    },
  } satisfies ConfiancaNoAparelho;
}
