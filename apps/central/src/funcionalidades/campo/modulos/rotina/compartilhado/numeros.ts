export function lerNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

const CASAS_DECIMAIS = 2;

export function textoDeQuantidade(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: Number.isInteger(valor) ? 0 : CASAS_DECIMAIS,
  });
}
