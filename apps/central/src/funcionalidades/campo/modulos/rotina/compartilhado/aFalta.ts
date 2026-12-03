export function aFalta(texto: string | undefined): { readonly oQueFalta?: string } {
  return texto === undefined ? {} : { oQueFalta: texto };
}
