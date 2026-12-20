export function inteiro(valor: number) {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
}

export function decimal(valor: number, casas: number) {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function reais(valor: number, casas: number) {
  return `R$ ${decimal(valor, casas)}`;
}

export function somar(valores: readonly number[]) {
  return valores.reduce((soma, valor) => soma + valor, 0);
}

export function formatarKgPorT(valor: number) {
  return Number(valor.toFixed(9)).toLocaleString('pt-BR', { maximumFractionDigits: 9 });
}

export const somaDaFormulaConfere = (totalKg: number) => Math.abs(totalKg - 1000) <= 1e-6;

export function percentualComSinal(valor: number) {
  const arredondado = Math.round(valor);
  if (arredondado === 0) return '0%';
  return `${arredondado > 0 ? '+' : '−'}${inteiro(Math.abs(arredondado))}%`;
}

export function variacaoEmPercentual(real: number, alvo: number) {
  return alvo === 0 ? 0 : (real / alvo - 1) * 100;
}
