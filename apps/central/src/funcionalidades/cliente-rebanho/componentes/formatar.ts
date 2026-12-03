export function inteiro(valor: number) {
  return valor.toLocaleString('pt-BR');
}

export function decimal(valor: number, casas: number) {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function reais(valor: number) {
  return `R$ ${inteiro(valor)}`;
}

export function somar(valores: readonly number[]) {
  return valores.reduce((soma, valor) => soma + valor, 0);
}
