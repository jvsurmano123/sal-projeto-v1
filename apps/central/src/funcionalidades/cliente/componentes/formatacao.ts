export function inteiroPtBr(valor: number) {
  return valor.toLocaleString('pt-BR');
}

export function decimalPtBr(valor: number, casas: number) {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}
