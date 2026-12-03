export function textoDoDia(dia: string): string {
  const [ano, mes, numero] = dia.slice(0, 10).split('-');
  return `${numero ?? ''}/${mes ?? ''}/${ano ?? ''}`;
}

export function textoEmReais(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function textoDoNumero(valor: number): string {
  return valor.toLocaleString('pt-BR');
}

export function textoDoMes(mes: string): string {
  const [ano, numero] = mes.split('-');
  const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${NOMES[Number(numero) - 1] ?? ''}/${ano ?? ''}`;
}
