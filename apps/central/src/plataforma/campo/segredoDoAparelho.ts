const CHAVE = 'central:campo:segredo';

function novo() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export function segredoDoAparelho(armazenamento: Pick<Storage, 'getItem' | 'setItem'>): () => string {
  return () => {
    const guardado = armazenamento.getItem(CHAVE);
    if (guardado !== null) return guardado;
    const segredo = novo();
    armazenamento.setItem(CHAVE, segredo);
    return segredo;
  };
}
