import { novoUuidV7 } from '../ids.ts';

const CHAVE = 'central:campo:aparelho';

export function idDoAparelho(armazenamento: Pick<Storage, 'getItem' | 'setItem'>): () => string {
  return () => {
    const guardado = armazenamento.getItem(CHAVE);
    if (guardado !== null) return guardado;
    const novo = `aparelho-${novoUuidV7()}`;
    armazenamento.setItem(CHAVE, novo);
    return novo;
  };
}
