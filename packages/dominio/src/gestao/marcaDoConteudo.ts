const PRIMEIRA_SEMENTE = 0x811c9dc5;
const SEGUNDA_SEMENTE = 0x9747b28c;
const PRIMO = 0x01000193;
const BASE_HEXADECIMAL = 16;
const DIGITOS_DA_PARTE = 8;

function parteDaMarca(texto: string, semente: number): string {
  let marca = semente;
  for (let posicao = 0; posicao < texto.length; posicao += 1) {
    marca = Math.imul(marca ^ texto.charCodeAt(posicao), PRIMO) >>> 0;
  }
  return marca.toString(BASE_HEXADECIMAL).padStart(DIGITOS_DA_PARTE, '0');
}

export function marcaDoTexto(texto: string): string {
  return `${parteDaMarca(texto, PRIMEIRA_SEMENTE)}${parteDaMarca(texto, SEGUNDA_SEMENTE)}`;
}
