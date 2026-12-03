const CASAS_DA_FRACAO = 4;

const CENTESIMOS = 100;

export const NOMES_DOS_MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

export function siglaDoMes(mes: number) {
  return (NOMES_DOS_MESES[mes - 1] ?? '').slice(0, 3);
}

export function formatarNumero(valor: number, casas = 0) {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function emPercentual(fracao: number) {
  return Math.round(fracao * CENTESIMOS * CENTESIMOS) / CENTESIMOS;
}

export function dePercentual(percentual: number) {
  return Number((percentual / CENTESIMOS).toFixed(CASAS_DA_FRACAO));
}

export function lerNumero(texto: string) {
  const limpo = texto.trim().replaceAll('.', '').replace(',', '.');
  if (limpo === '') return Number.NaN;
  return Number(limpo);
}

export function formatarDia(dia: string) {
  const [ano = '', mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}/${ano}`;
}

export function nomeDoGrupo(grupo: string) {
  const minusculo = grupo.toLocaleLowerCase('pt-BR');
  return `${minusculo.charAt(0).toLocaleUpperCase('pt-BR')}${minusculo.slice(1)}`;
}

export function textoDeQuantidade(quantidade: number, singular: string, plural: string) {
  return `${formatarNumero(quantidade)} ${quantidade === 1 ? singular : plural}`;
}
