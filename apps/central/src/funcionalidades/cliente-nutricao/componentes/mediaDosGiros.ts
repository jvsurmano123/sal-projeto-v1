export function mediaPorCabeca<T extends { readonly cabecas: number }>(
  giros: readonly T[],
  campo: (giro: T) => number | null,
): number | null {
  const comValor = giros.flatMap((giro) => {
    const valor = campo(giro);
    return valor === null ? [] : [{ valor, cabecas: giro.cabecas }];
  });
  const cabecas = comValor.reduce((soma, item) => soma + item.cabecas, 0);
  if (cabecas === 0) return null;
  return comValor.reduce((soma, item) => soma + item.valor * item.cabecas, 0) / cabecas;
}
