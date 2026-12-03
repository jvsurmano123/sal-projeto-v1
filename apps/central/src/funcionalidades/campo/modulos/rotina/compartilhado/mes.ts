const MESES = [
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
];

export function mesPorExtenso(dia: string): string {
  const [ano = '', mes = '1'] = dia.split('-');
  return `${MESES[Number(mes) - 1] ?? ''} de ${ano}`;
}

export function nomeDoMes(dia: string): string {
  const [, mes = '1'] = dia.split('-');
  return MESES[Number(mes) - 1] ?? '';
}
