export function lerDecimal(texto: string): number | null {
  const numero = Number(texto.replaceAll('.', '').replace(',', '.'));
  return texto.trim() === '' || !Number.isFinite(numero) || numero < 0 ? null : numero;
}
