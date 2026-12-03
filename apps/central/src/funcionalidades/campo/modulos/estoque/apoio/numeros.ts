export function lerQuantidade(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

export function quantidadePositiva(texto: string): number | null {
  const lido = lerQuantidade(texto);
  return lido !== null && lido > 0 ? lido : null;
}
