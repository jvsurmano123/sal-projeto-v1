export function paraBase64(bytes: Uint8Array): string {
  let binario = '';
  const bloco = 0x8000;
  for (let inicio = 0; inicio < bytes.length; inicio += bloco) {
    binario += String.fromCharCode(...bytes.subarray(inicio, inicio + bloco));
  }
  return btoa(binario);
}
